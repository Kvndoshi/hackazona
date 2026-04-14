"""
Azure Translator Text API client.

Simple fallback translation service for ASL endpoint.
Docs: https://docs.microsoft.com/en-us/azure/cognitive-services/translator/
"""

import httpx


async def translate_text_azure(
    text: str,
    source_lang: str,
    target_lang: str,
    api_key: str,
    region: str = "eastus"
) -> str:
    """
    Translate text using Azure Translator API.

    Args:
        text: Text to translate
        source_lang: Source language code (e.g., "en")
        target_lang: Target language code (e.g., "es")
        api_key: Azure Translator API key
        region: Azure region (default: eastus)

    Returns:
        Translated text string
    """
    endpoint = "https://api.cognitive.microsofttranslator.com/translate"
    params = {
        "api-version": "3.0",
        "from": source_lang,
        "to": target_lang,
    }
    headers = {
        "Ocp-Apim-Subscription-Key": api_key,
        "Ocp-Apim-Subscription-Region": region,
        "Content-Type": "application/json",
    }
    body = [{"text": text}]

    async with httpx.AsyncClient() as client:
        response = await client.post(
            endpoint,
            params=params,
            headers=headers,
            json=body,
            timeout=10.0,
        )
        response.raise_for_status()
        result = response.json()

        # Extract translated text from response
        if result and len(result) > 0:
            translations = result[0].get("translations", [])
            if translations and len(translations) > 0:
                return translations[0].get("text", text)

        return text
