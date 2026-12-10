import type { ImageURISource } from "react-native";
import config, { mediaUrl } from "./config";
import { peekToken } from "./api/tokenStore";

/**
 * An <Image> source for a media path (a maid's photo, an attendance proof).
 *
 * Uploaded files (/documents, /uploads) are served only to signed-in users, and
 * an <Image> can't add the auth header on its own, so attach the resident's
 * token to requests for our file host. Other hosts get a bare URI: the token
 * must never leave our servers.
 *
 * Kept out of config.ts so that module stays free of native imports.
 */
export const mediaSource = (path?: string | null): ImageURISource | null => {
  const uri = mediaUrl(path);
  if (!uri) return null;
  const token = peekToken();
  if (!token || !uri.startsWith(config.fileBaseUrl + "/")) return { uri };
  return { uri, headers: { Authorization: `Bearer ${token}` } };
};
