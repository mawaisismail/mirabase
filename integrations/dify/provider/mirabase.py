from dify_plugin import ToolProvider
from dify_plugin.errors.tool import ToolProviderCredentialValidationError
from mirabase import MirabaseError

from connection import client, explain


class MirabaseProvider(ToolProvider):
    def _validate_credentials(self, credentials: dict) -> None:
        try:
            with client(credentials) as mb:
                identity = mb.whoami()
                if not isinstance(identity, dict) or not identity.get("tenant_id") or not identity.get("principal"):
                    raise ToolProviderCredentialValidationError(
                        "Expected a Mirabase /v2/whoami response. Check the URL."
                    )
        except MirabaseError as exc:
            raise ToolProviderCredentialValidationError(explain(exc)) from None
        except ValueError:
            raise ToolProviderCredentialValidationError("Check the Mirabase API key and base URL.") from None
