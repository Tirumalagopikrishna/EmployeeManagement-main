const DEFAULT_PROD_API_URL = "https://employeemanagement-5-eoqf.onrender.com";

function normalizeBaseUrl(value) {
  const cleaned = (value || "")
    .trim()
    .replace(/^['"]|['"]$/g, "")
    .replace(/\/+$/, "");

  if (!cleaned) {
    return "";
  }
  if (/^https?:\/\//i.test(cleaned) || cleaned.startsWith("/")) {
    return cleaned;
  }
  return `https://${cleaned}`;
}

const configuredApiUrl = normalizeBaseUrl(import.meta.env.VITE_API_URL);
const baseApiUrl =
  configuredApiUrl || (import.meta.env.PROD ? DEFAULT_PROD_API_URL : "");

/**
 * Build a backend API URL.
 * Uses VITE_API_URL (or the default Render URL in production builds),
 * and falls back to relative paths for local Vite dev proxy.
 */
export function apiUrl(path) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return baseApiUrl ? `${baseApiUrl}${normalizedPath}` : normalizedPath;
}

/**
 * Parse a JSON API response and fail clearly if HTML (e.g. SPA fallback) is returned.
 */
export async function parseJsonResponse(response) {
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    const bodyPreview = (await response.text()).trim().slice(0, 80);
    if (bodyPreview.startsWith("<")) {
      throw new Error(
        `Received HTML instead of JSON from ${response.url || "the API"}. Verify the Render backend URL is reachable.`
      );
    }
    throw new Error(`Expected JSON response but received "${contentType || "unknown"}".`);
  }
  return response.json();
}
