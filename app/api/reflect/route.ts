import Anthropic from '@anthropic-ai/sdk'
import { NextRequest, NextResponse } from 'next/server'

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
})

export async function POST(req: NextRequest) {
  try {
    const { memories, letters, year, name } = await req.json()

    if (!memories || memories.length === 0) {
      return NextResponse.json({ reflection: 'No memories found for this year.' })
    }

    const memorySummary = memories
      .map((m: { title: string; content?: string; memory_date: string; tags?: string[] }) => {
        const date = new Date(m.memory_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
        const tags = m.tags?.length ? ` [${m.tags.join(', ')}]` : ''
        return `- ${date}: "${m.title}"${tags}${m.content ? ` â€” ${m.content.slice(0, 200)}` : ''}`
      })
      .join('\n')

    const letterSummary = letters?.length
      ? `\n\nLetters written this year:\n${letters.map((l: { title: string }) => `- "${l.title}"`).join('\n')}`
      : ''

    const prompt = `You are writing a deeply personal, warm, and insightful annual reflection for ${name}, based on the memories they recorded in ${year}.

Here are their memories from ${year}:
${memorySummary}${letterSummary}

Write a thoughtful reflection of 3-4 paragraphs in second person ("you"). 

The reflection should:
- Find patterns and themes across the year that the person might not have noticed
- Speak to growth, change, or continuity in their life
- Name something specific from their memories that stands out
- End with a forward-looking thought about what this year means in the longer arc of their life
- Feel like it was written by someone who knows them deeply

Tone: warm, intelligent, literary â€” like a wise friend who has read your diary. Not clinical. Not generic. 

Write only the reflection text, no titles or headings.`

    const message = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }],
    })

    const reflection = message.content[0].type === 'text' ? message.content[0].text : ''

    return NextResponse.json({ reflection })
  } catch (error) {
    console.error('Reflection error:', error)
    return NextResponse.json({ error: 'Failed to generate reflection' }, { status: 500 })
  }
}

