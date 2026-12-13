const OPENROUTER_API_KEY =
  '';

const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

const OPENROUTER_MODEL = 'openrouter/free';

const OCR_PROMPT = `
You are an expert multilingual OCR system.

Extract all visible text from the uploaded image.

Instructions:
- Recognize English, Arabic, Urdu, Hindi and Marathi.
- Carefully recognize Urdu Nastaliq and Arabic Naskh fonts.
- Understand right-to-left text.
- Preserve original text and language.
- Preserve Arabic and Urdu numeric characters.
- Preserve table rows and column relationships.
- Do not translate the extracted text.
- Do not summarize the text.
- Do not invent missing or unreadable characters.
- Mark unreadable text as [UNREADABLE].
- Return only the extracted text.
`;

export const recognizeImageWithOpenRouter = async (
  imageBase64: string,
  mimeType: string = 'image/jpeg',
  model: string = OPENROUTER_MODEL,
) => {
  if (!imageBase64) {
    throw new Error('Image data is required');
  }

  const startTime = Date.now();

  const response = await fetch(OPENROUTER_API_URL, {
    method: 'POST',

    headers: {
      Authorization: `Bearer ${OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
    },

    body: JSON.stringify({
      model,

      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: OCR_PROMPT,
            },
            {
              type: 'image_url',
              image_url: {
                url: `data:${mimeType};base64,${imageBase64}`,
              },
            },
          ],
        },
      ],

      max_completion_tokens: 4096,
      stream: false,
    }),
  });

  const result = await response.json();

  if (!response.ok || result.error) {
    console.log('OpenRouter API Error:', {
      status: response.status,
      error: result.error,
    });

    throw new Error(
      result?.error?.message || 'OpenRouter image recognition failed',
    );
  }

  const choice = result.choices?.[0];
  const extractedText = choice?.message?.content;

  if (typeof extractedText !== 'string' || !extractedText.trim()) {
    throw new Error('No text extracted from image');
  }

  if (choice.finish_reason === 'length') {
    throw new Error('Extracted text was truncated');
  }

  const extractionResult = {
    text: extractedText,
    model: result.model,
    usage: result.usage,
    responseTime: Date.now() - startTime,
  };

  console.log('OpenRouter Model:', result.model);
  console.log('Extracted Text:', extractedText);
  console.log('Token Usage:', result.usage);
  console.log('Response Time:', extractionResult.responseTime, 'ms');

  return extractionResult;
};
