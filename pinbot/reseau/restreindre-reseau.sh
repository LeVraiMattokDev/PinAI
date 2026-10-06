#!/usr/bin/env bash
# Pare-feu des ordinateurs de PinBot : Internet public seulement.
#
# Les conteneurs gardent l'accès au web public, mais ne peuvent plus joindre :
#   - la machine elle-même (Postgres, le site, le superviseur) ;
#   - le réseau local, Proxmox et les plages privées (10/8, 172.16/12,
#     192.168/16, CGNAT, lien-local et métadonnées 169.254.169.254) ;
#   - le multicast et les plages réservées, en IPv4 comme en IPv6.
#
# Les règles portent sur le préfixe des ponts que le superviseur attribue à
# chaque ordinateur (pbc…), jamais sur les sous-réseaux de Docker, qui
# changent. Il faut le moteur Docker avec le pare-feu iptables (chaîne
# DOCKER-USER). Adapté de restrict-computer-egress.sh, Rakazo (Apache-2.0).
#
#   sudo bash restreindre-reseau.sh            # appliquer et rendre permanent
#   sudo bash restreindre-reseau.sh --appliquer  # appliquer seulement (service systemd)
#   bash restreindre-reseau.sh --afficher       # montrer les règles sans rien changer
#   sudo bash restreindre-reseau.sh --retirer    # tout enlever

set -Eeuo pipefail
PREFIXE="pbc"
CHEMIN=/usr/local/sbin/pinbot-reseau
UNITE=/etc/systemd/system/pinbot-reseau.service

interdites_v4="0.0.0.0/8 10.0.0.0/8 100.64.0.0/10 127.0.0.0/8 169.254.0.0/16 172.16.0.0/12 192.0.0.0/24 192.168.0.0/16 198.18.0.0/15 224.0.0.0/4 240.0.0.0/4"
interdites_v6="::1/128 fc00::/7 fe80::/10 ff00::/8"

# Les résolveurs de la machine. Sur un réseau local, ils tombent dans les
# plages interdites : sans exception, le relais DNS de Docker, qui les
# interroge depuis le conteneur, ne résolvait plus aucun nom, et le
# navigateur affichait DNS_PROBE_FINISHED_NO_INTERNET. Seul le port 53 est
# rouvert, et seulement vers eux.
resolveurs() {
  local famille="$1"
  awk '/^nameserver/ {print $2}' /etc/resolv.conf 2>/dev/null | while read -r ns; do
    case "$ns" in 127.*|::1) continue ;; esac
    if [ "$famille" = iptables ] && [[ "$ns" == *.* && "$ns" != *:* ]]; then echo "$ns"; fi
    if [ "$famille" = ip6tables ] && [[ "$ns" == *:* ]]; then echo "$ns"; fi
  done
}

regles() {
  local famille="$1" plages="$2"
  # L'ordre compte : le retour à Docker pour un même pont avant les refus, et
  # dans INPUT l'acceptation des réponses avant le refus général — sans quoi
  # le superviseur ne joindrait plus l'écran qu'il a lui-même publié.
  echo "DOCKER-USER -i ${PREFIXE}+ -o ${PREFIXE}+ -j RETURN"
  for ns in $(resolveurs "$famille"); do
    echo "DOCKER-USER -i ${PREFIXE}+ -d ${ns} -p udp --dport 53 -j RETURN"
    echo "DOCKER-USER -i ${PREFIXE}+ -d ${ns} -p tcp --dport 53 -j RETURN"
  done
  for plage in $plages; do echo "DOCKER-USER -i ${PREFIXE}+ -d ${plage} -j DROP"; done
  echo "INPUT -i ${PREFIXE}+ -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT"
  echo "INPUT -i ${PREFIXE}+ -j DROP"
}

appliquer_famille() {
  local outil="$1" plages="$2"
  # Trente secondes au plus : au démarrage de la machine, Docker crée la
  # chaîne un peu après nous. Au-delà, elle ne viendra pas, et attendre sans
  # fin bloquerait `systemctl` en silence.
  local essais=0
  until "$outil" -L DOCKER-USER -n >/dev/null 2>&1; do
    essais=$((essais + 1))
    if [ "$essais" -ge 15 ]; then
      echo "$outil : chaîne DOCKER-USER introuvable. Docker utilise-t-il le pare-feu iptables ?" >&2
      return 1
    fi
    sleep 2
  done
  # On repart de zéro à chaque application : les règles de PinBot d'abord
  # retirées, puis remises en tête, dans l'ordre.
  retirer_famille "$outil" "$plages"
  local i=1
  while read -r chaine reste; do
    if [ "$chaine" = "DOCKER-USER" ]; then
      "$outil" -I DOCKER-USER "$i" $reste
      i=$((i + 1))
    else
      "$outil" -I "$chaine" 1 $reste
    fi
  done < <(regles "$outil" "$plages" | grep '^DOCKER-USER'; regles "$outil" "$plages" | grep '^INPUT' | tac)
}

retirer_famille() {
  local outil="$1" plages="$2"
  while read -r chaine reste; do
    while "$outil" -C "$chaine" $reste >/dev/null 2>&1; do "$outil" -D "$chaine" $reste; done
  done < <(regles "$outil" "$plages")
}

case "${1:-}" in
  --afficher)
    regles iptables "$interdites_v4" | sed 's/^/iptables -A /'
    regles ip6tables "$interdites_v6" | sed 's/^/ip6tables -A /'
    ;;
  --appliquer)
    appliquer_famille iptables "$interdites_v4"
    # Docker ne crée la chaîne IPv6 que si l'IPv6 des conteneurs est activé ;
    # sans elle, les conteneurs n'ont pas d'IPv6, et il n'y a rien à fermer.
    if [ -e /proc/net/if_inet6 ] && ip6tables -L DOCKER-USER -n >/dev/null 2>&1; then
      appliquer_famille ip6tables "$interdites_v6"
    else
      echo "IPv6 : pas de chaîne DOCKER-USER, les conteneurs n'ont pas d'IPv6 — rien à fermer."
    fi
    ;;
  --retirer)
    retirer_famille iptables "$interdites_v4" || true
    retirer_famille ip6tables "$interdites_v6" || true
    systemctl disable --now pinbot-reseau.service 2>/dev/null || true
    rm -f "$UNITE" "$CHEMIN"
    systemctl daemon-reload
    ;;
  "")
    install -m 0755 "$0" "$CHEMIN"
    cat > "$UNITE" <<UNIT
[Unit]
Description=Pare-feu des ordinateurs de PinBot
After=docker.service
Requires=docker.service

[Service]
Type=oneshot
ExecStart=$CHEMIN --appliquer
RemainAfterExit=yes

[Install]
WantedBy=multi-user.target
UNIT
    systemctl daemon-reload
    # `restart` et non `enable --now` : le service, à usage unique, reste
    # « actif » après sa première exécution, et `--now` ne relançait rien.
    # Une version corrigée du script s'installait sans s'appliquer.
    systemctl enable pinbot-reseau.service
    systemctl restart pinbot-reseau.service
    echo "Règles appliquées et rendues permanentes."
    ;;
  *)
    echo "Usage : $0 [--appliquer|--afficher|--retirer]" >&2
    exit 2
    ;;
esac
