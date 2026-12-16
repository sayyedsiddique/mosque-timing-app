const ROBOFLOW_API_KEY = '';

const ROBOFLOW_URL =
  'https://serverless.roboflow.com/sayyed-siddique/workflows/gemini-4-carbon-ocr';

export const extractTextFromImage = async (base64Image: string) => {
  try {
    const response = await fetch(ROBOFLOW_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        api_key: ROBOFLOW_API_KEY,
        inputs: {
          image: {
            type: 'base64',
            value: base64Image,
          },
        },
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(JSON.stringify(result));
    }

    console.log('Roboflow OCR Response:', JSON.stringify(result, null, 2));

    return result;
  } catch (error) {
    console.error('Roboflow OCR Error:', error);
    throw error;
  }
};
