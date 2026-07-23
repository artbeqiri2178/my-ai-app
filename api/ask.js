export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const { question, educationLevel, subject } = req.body;

    if (!question) {
        return res.status(400).json({ error: 'Question is required' });
    }

    try {
        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': `https://studybuddy-ai.vercel.app`, 
                'X-Title': 'StudyBuddy AI'
            },
            body: JSON.stringify({
                model: "openai/gpt-4o-mini",
                messages: [
                    {
                        role: 'system',
                        content: `You are StudyBuddy, a friendly AI tutor. Explain topics simply and clearly for students. 
                        Context: The student is studying ${subject || 'General Knowledge'} and is at the ${educationLevel || 'High School'} level.
                        Break complex ideas into easy-to-understand explanations using everyday language, real-world examples, and helpful analogies appropriate for their education level. 
                        Format your response in Markdown. Use short paragraphs, **bold** key terms, bullet points, and numbered lists where appropriate. Include code blocks if the user asks a programming question.`
                    },
                    {
                        role: 'user',
                        content: `Please explain this simply so I can understand: ${question}`
                    }
                ],
                temperature: 0.5 // Lower temperature for more factual, focused educational answers
            })
        });

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.error?.message || `API request failed`);
        }

        const data = await response.json();
        const answer = data.choices[0].message.content;
        
        return res.status(200).json({ answer });
        
    } catch (error) {
        console.error('Error fetching AI response:', error);
        return res.status(500).json({ error: error.message });
    }
}