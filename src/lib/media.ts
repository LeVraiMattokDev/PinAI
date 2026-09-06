/** Une adresse de média est toujours l'empreinte SHA-256 de ses octets. */
const DIGEST = /^[a-f0-9]{64}$/;

export function isMediaDigest(value: string) {
  return DIGEST.test(value);
}

export function mediaUrl(digest: string) {
  return `/media/${digest}`;
}
