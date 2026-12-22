from urllib.error import URLError

from mirabase import Mirabase, MirabaseConnectionError, MirabaseError

REQUEST_TIMEOUT = 20
ANSWER_TIMEOUT = 60


def client(credentials: dict, *, timeout: float = REQUEST_TIMEOUT) -> Mirabase:
    key = credentials.get("api_key")
    address = credentials.get("base_url", "https://api.mirabase.io")
    # Never fall back to a key or endpoint inherited from the plugin daemon.
    if not isinstance(key, str) or not key.strip() or not isinstance(address, str) or not address.strip():
        raise ValueError("Supply a Mirabase API key and base URL.")
    return Mirabase(api_key=key.strip(), base_url=address.strip(), timeout=timeout, max_retries=0)


def explain(error: MirabaseError) -> str:
    # Upstream messages may quote private document text or request headers.
    cause = error.__cause__
    if isinstance(cause, URLError):
        cause = cause.reason
    if isinstance(error, MirabaseConnectionError) and isinstance(cause, TimeoutError):
        return "The request to Mirabase timed out. Try again."
    if error.code == "invalid_base_url":
        return "Check the Mirabase base URL. Use HTTPS for public addresses."
    if error.code == "space_required":
        return "Select a Space in this Dify tool node. This Mirabase key has no default Space."
    return {
        0: "Cannot connect to Mirabase. Check the base URL, network and API key format.",
        401: "Mirabase rejected the API key. Check or replace it.",
        402: "Mirabase requires payment for this request. Check the balance, budget, or API key limits.",
        403: "The Mirabase key lacks permission for this operation.",
        404: "Mirabase could not find the resource. Check the base URL, Space and path.",
        429: "Mirabase rate limit reached. Try again later.",
    }.get(error.status, f"Mirabase request failed (HTTP {error.status}). Check the server and tool inputs.")
