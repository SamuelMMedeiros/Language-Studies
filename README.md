# Polyglot AI — Plataforma de Imersão em Idiomas com Auto-Abastecimento

Aplicação web em **React + TypeScript + Tailwind CSS** com suporte completo a **Inglês, Japonês, Espanhol e Italiano**, equipada com motor de **auto-abastecimento contínuo por IA**.

## Como funciona o Auto-Abastecimento
1. Sempre que você marca cards como **Dominados** e a fila pendente de um idioma cai para o limite configurado (padrão: `≤ 2 cards`), o observador automático aciona `generateCardsWithAI()` em segundo plano.
2. A IA recebe a lista dos termos já estudados para evitar repetições e injeta novos flashcards com tradução, pronúncia/leitura, frase contextualizada e macete de memorização.
3. Você também pode pedir remessas sob demanda digitando qualquer tópico específico (ex.: *"italiano para restaurantes"*, *"falsos cognatos"*, *"gírias"*).

## Como rodar localmente
```bash
npm install
npm run dev
```

Para usar a geração real via **Google Gemini API** (ou APIs compatíveis com OpenAI/Groq/Ollama), clique no botão **Motor IA** no canto superior direito da interface e cole sua chave de API.
