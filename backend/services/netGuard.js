/**
 * Keeps the website scanner on the public internet.
 *
 * Anyone can ask us to scan a website without signing in, and a scan's summary is shown back to
 * them. Without this, "yoursite.com" could be 127.0.0.1, a name that resolves to an internal
 * address, or a site that redirects there, and we would read our own server's internal pages.
 *
 *   isPublicHostname(name)  refuses IP literals, localhost and internal-only names
 *   safeLookup              a DNS lookup for http(s).get that refuses private/reserved addresses.
 *                           It runs at connect time, for every request and every redirect, so a
 *                           name can't pass a check and then resolve somewhere else (DNS rebinding).
 *   isAllowedUrl(url)       http(s) only, default ports only, public hostname
 */
import dns from "dns";
import net from "net";

function v4ToInt(ip) {
  return ip.split(".").reduce((n, o) => (n << 8) + Number(o), 0) >>> 0;
}

const V4_BLOCKS = [
  ["0.0.0.0", 8], // "this network"
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local, cloud metadata (169.254.169.254)
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // IETF protocol assignments
  ["192.0.2.0", 24], // documentation
  ["192.88.99.0", 24], // 6to4 relay
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // documentation
  ["203.0.113.0", 24], // documentation
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved, broadcast
].map(([base, bits]) => [v4ToInt(base), bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0]);

function isPrivateV4(ip) {
  const n = v4ToInt(ip);
  return V4_BLOCKS.some(([base, mask]) => ((n & mask) >>> 0) === base);
}

function isPrivateV6(ip) {
  const a = ip.toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
  if (a === "::" || a === "::1") return true;
  // IPv4-mapped / -compatible (::ffff:10.0.0.1, ::10.0.0.1) and NAT64 (64:ff9b::/96): check the IPv4 part.
  const tail = a.match(/(?:^::(?:ffff:)?|^64:ff9b::)(\d+\.\d+\.\d+\.\d+)$/);
  if (tail) return isPrivateV4(tail[1]);
  const first = parseInt(a.split(":")[0] || "0", 16);
  if ((first & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((first & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((first & 0xffc0) === 0xfec0) return true; // fec0::/10 old site-local
  if ((first & 0xff00) === 0xff00) return true; // ff00::/8 multicast
  if (first === 0x2001 && parseInt(a.split(":")[1] || "0", 16) === 0x0db8) return true; // documentation
  return false;
}

/** True for any address we must never connect to. Unknown formats count as private. */
export function isPrivateIp(ip) {
  const fam = net.isIP(ip);
  if (fam === 4) return isPrivateV4(ip);
  if (fam === 6) return isPrivateV6(ip);
  return true;
}

/** A hostname that is a real public name: not an IP literal, not localhost or an internal-only name. */
export function isPublicHostname(host) {
  const h = String(host || "").toLowerCase().replace(/\.$/, "");
  if (!h || net.isIP(h.replace(/^\[|\]$/g, ""))) return false;
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(h)) return false;
  // Numeric-looking names (e.g. 2130706433, 0x7f.1) some resolvers treat as IPs.
  if (/^[0-9.]+$/.test(h) || /^0x/i.test(h) || /\.[0-9]+$/.test(h)) return false;
  if (/(^|\.)(localhost|local|internal|intranet|lan|home|corp|localdomain|test|invalid|example)$/.test(h)) return false;
  if (h === "metadata.google.internal" || h.endsWith(".internal")) return false;
  return true;
}

/** http(s) to a public hostname on the default port. */
export function isAllowedUrl(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  if (u.username || u.password) return false;
  if (u.port && !((u.protocol === "https:" && u.port === "443") || (u.protocol === "http:" && u.port === "80"))) return false;
  return isPublicHostname(u.hostname);
}

/** dns.lookup that refuses private addresses. Pass as `lookup` to http.get / https.get. */
export function safeLookup(hostname, options, callback) {
  if (typeof options === "function") {
    callback = options;
    options = {};
  }
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err);
    const list = Array.isArray(addresses) ? addresses : [{ address: addresses, family: options.family || 4 }];
    const bad = list.find((a) => isPrivateIp(a.address));
    if (bad || !list.length) {
      const e = new Error(`Refusing to connect to a private address for ${hostname}`);
      e.code = "EPRIVATE";
      return callback(e);
    }
    if (options.all) return callback(null, list);
    return callback(null, list[0].address, list[0].family);
  });
}

export default { isPrivateIp, isPublicHostname, isAllowedUrl, safeLookup };
