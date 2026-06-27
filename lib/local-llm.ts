const OLLAMA_URL = process.env.OLLAMA_URL ?? 'http://localhost:11434/api/generate';
const MODEL = process.env.OLLAMA_MODEL ?? 'llama3.2';

export async function organizeTranscription(rawText: string): Promise<string> {
  const prompt = `Você é um assistente especializado em organizar transcrições de áudio/vídeo em português.

Sua tarefa é organizar e limpar a transcrição bruta abaixo seguindo EXATAMENTE estas regras:

REGRAS DE LIMPEZA:
1. Remova palavras de preenchimento e vícios de linguagem: "ãhn", "ééé", "tipo", "né", "assim", "então", "bom", "certo", "ok ok", "hm", "ah", "uh", "hmm"
2. Corrija apenas erros óbvios de transcrição automática (palavras trocadas por fonética similar)
3. Não corrija a gramática do falante — preserve o estilo de fala original

REGRAS DE FORMATAÇÃO:
4. Divida o texto em parágrafos curtos de 3-5 frases
5. Quando identificar mudança clara de tópico ou assunto, adicione uma linha em branco extra entre os parágrafos
6. Não adicione títulos, subtítulos, marcadores ou qualquer outra formatação especial

REGRAS ABSOLUTAS:
7. NÃO invente, adicione ou substitua informações — preservar o significado original é prioridade máxima
8. Se não conseguir entender uma parte, deixe como está — não adivinhe
9. Mantenha o texto em português

Transcrição bruta para organizar:
---
${rawText}
---

Retorne APENAS o texto organizado, sem comentários, sem explicações, sem delimitadores.`;

  let response: Response;
  try {
    response = await fetch(OLLAMA_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: MODEL, prompt, stream: false }),
    });
  } catch {
    throw new Error(
      `Ollama não está rodando. Inicie com: ollama serve\n` +
        `Certifique-se também de ter baixado o modelo: ollama pull ${MODEL}`
    );
  }

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    if (body.includes('model') && body.includes('not found')) {
      throw new Error(
        `Modelo "${MODEL}" não encontrado no Ollama. Baixe com: ollama pull ${MODEL}`
      );
    }
    throw new Error(
      `Ollama retornou erro ${response.status}. Verifique se o servidor está rodando: ollama serve`
    );
  }

  const data = (await response.json()) as { response: string };
  return data.response.trim();
}
