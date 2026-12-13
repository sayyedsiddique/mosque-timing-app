const GEMINI_API_KEY = '';
const GEMINI_MODEL = 'gemini-3.8-flash';

export const extractPrayerTimes = async (
  imageBase64: string,
  mimeType: string = 'image/jpeg',
) => {
  const response = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/interactions',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': GEMINI_API_KEY,
      },
      body: JSON.stringify({
        model: GEMINI_MODEL,
        input: [
          {
            type: 'text',
            text: `
              Extract prayer timings from this mosque image.

              Instructions:
              - Read English, Hindi, Urdu and Arabic text.
              - Identify Azaan and Jamaat timings.
              - Identify Fajr, Dhuhr, Asr, Maghrib,
                Isha and Jummah.
              - Convert timings into 24-hour HH:mm format
                when AM/PM can be determined.
              - Return null for missing or unclear timings.
              - Do not invent timings.
              - Return only valid JSON without markdown.

              Expected JSON format:
              {
                "mosqueName": null,
                "prayerTimes": {
                  "fajr": {"azaan": null, "jamaat": null},
                  "dhuhr": {"azaan": null, "jamaat": null},
                  "asr": {"azaan": null, "jamaat": null},
                  "maghrib": {"azaan": null, "jamaat": null},
                  "isha": {"azaan": null, "jamaat": null},
                  "jummah": {"azaan": null, "jamaat": null}
                }
              }
            `,
          },
          {
            type: 'image',
            data: imageBase64,
            mime_type: mimeType,
          },
        ],
      }),
    },
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result?.error?.message || 'Gemini extraction failed');
  }

  // Log the raw response during initial testing.
  console.log('Gemini Response:', result);

  return result;
};
