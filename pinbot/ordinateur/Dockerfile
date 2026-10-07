# L'ordinateur de PinBot : un bureau Linux par compte, piloté par le worker
# à travers le superviseur. Adapté de l'image « computer » de Rakazo
# (Apache-2.0, voir NOTICE), réduite à un seul bureau par ordinateur.
#
#   docker build -t pinai/pinbot-ordinateur:2 pinbot/ordinateur
FROM debian:bookworm-slim

# Les outils de travail du bot. Rien ne s'installe ensuite : le conteneur
# tourne sans privilège, sans `sudo`, et sans possibilité d'escalade.
RUN apt-get update && apt-get install -y --no-install-recommends \
    xvfb x11vnc fluxbox xdotool x11-utils x11-xserver-utils imagemagick \
    novnc websockify python3 python3-openpyxl \
    chromium fonts-liberation fonts-dejavu-core fonts-noto-color-emoji \
    ca-certificates procps bash locales dbus-x11 xclip \
    curl git jq unzip poppler-utils pandoc \
  && rm -rf /var/lib/apt/lists/* \
  && sed -i 's/^# fr_CH.UTF-8 UTF-8/fr_CH.UTF-8 UTF-8/' /etc/locale.gen && locale-gen \
  # Debian force la mémoire partagée de Chromium sur le disque dès que
  # /dev/shm fait moins de 3,8 Go. Le conteneur en a une à sa mesure.
  && rm -f /etc/chromium.d/dev-shm \
  && groupadd --gid 1000 pinbot \
  && useradd --uid 1000 --gid pinbot --create-home --shell /bin/bash pinbot \
  && mkdir -p /etc/pinbot

ENV DISPLAY=:1 \
    HOME=/home/pinbot \
    LANG=fr_CH.UTF-8 \
    TZ=Europe/Zurich

COPY --chmod=755 demarrer.sh /usr/local/bin/pinbot-ordinateur
COPY --chmod=755 pinbot-navigateur /usr/local/bin/pinbot-navigateur
COPY --chmod=755 pinbot-page /usr/local/bin/pinbot-page
COPY --chmod=644 fluxbox-init /etc/pinbot/fluxbox-init
COPY --chmod=644 ecran.html /usr/share/novnc/pinbot.html
# Une copie extraite d'un dépôt Windows garde ses CRLF : les shebangs ne
# trouveraient plus leur interpréteur.
RUN sed -i 's/\r$//' /usr/local/bin/pinbot-ordinateur /usr/local/bin/pinbot-navigateur \
      /usr/local/bin/pinbot-page /etc/pinbot/fluxbox-init

WORKDIR /home/pinbot
EXPOSE 6080
USER 1000:1000
CMD ["/usr/local/bin/pinbot-ordinateur"]
