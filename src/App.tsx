import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Sparkles,
  Volume2,
  RotateCw,
  CheckCircle2,
  Settings,
  Plus,
  RefreshCw,
  Zap,
  BookOpen,
  Trash2,
  X,
  KeyRound,
  Bot,
} from 'lucide-react';
import { AIConfig, LanguageCode, StudyCard } from './types';
import { INITIAL_CARDS, LANGUAGES } from './seedData';
import { generateCardsWithAI } from './aiService';

const STORAGE_CARDS_KEY = 'polyglot_ai_cards_v2';
const STORAGE_CONFIG_KEY = 'polyglot_ai_config_v2';

const DEFAULT_AI_CONFIG: AIConfig = {
  provider: 'gemini',
  apiKey: '',
  model: 'gemini-2.5-flash',
  baseUrl: 'https://api.openai.com/v1',
  autoRefillThreshold: 2,
  autoRefillEnabled: true,
};

export default function App() {
  const [cards, setCards] = useState<StudyCard[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CARDS_KEY);
      return saved ? JSON.parse(saved) : INITIAL_CARDS;
    } catch {
      return INITIAL_CARDS;
    }
  });

  const [aiConfig, setAiConfig] = useState<AIConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CONFIG_KEY);
      return saved ? { ...DEFAULT_AI_CONFIG, ...JSON.parse(saved) } : DEFAULT_AI_CONFIG;
    } catch {
      return DEFAULT_AI_CONFIG;
    }
  });

  const [selectedLang, setSelectedLang] = useState<LanguageCode>('it');
  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [autoFeedStatus, setAutoFeedStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [customTopic, setCustomTopic] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [filterMode, setFilterMode] = useState<'pending' | 'all'>('pending');

  // Evita disparos duplicados do motor de auto-abastecimento
  const autoRefillLockRef = useRef<Record<string, boolean>>({});

  useEffect(() => {
    localStorage.setItem(STORAGE_CARDS_KEY, JSON.stringify(cards));
  }, [cards]);

  useEffect(() => {
    localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(aiConfig));
  }, [aiConfig]);

  const langCards = cards.filter((c) => c.language === selectedLang);
  const pendingCards = langCards.filter((c) => !c.mastered);
  const visibleCards = filterMode === 'pending' ? pendingCards : langCards;

  const currentCard = visibleCards[activeCardIndex] || visibleCards[0] || null;

  const triggerGeneration = useCallback(
    async (lang: LanguageCode, count = 4, topic?: string, isAuto = false) => {
      setIsGenerating(true);
      setErrorMsg(null);
      if (isAuto) {
        setAutoFeedStatus(`IA reabastecendo trilha de ${LANGUAGES[lang].name} automaticamente...`);
      }

      try {
        const existingFronts = cards.filter((c) => c.language === lang).map((c) => c.front);
        const newCards = await generateCardsWithAI(aiConfig, lang, count, topic, existingFronts);
        setCards((prev) => [...prev, ...newCards]);
        if (isAuto) {
          setAutoFeedStatus(`+${newCards.length} novos cards de ${LANGUAGES[lang].name} gerados pela IA!`);
          setTimeout(() => setAutoFeedStatus(null), 4000);
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Erro desconhecido ao gerar cards.';
        setErrorMsg(message);
        setAutoFeedStatus(null);
      } finally {
        setIsGenerating(false);
      }
    },
    [aiConfig, cards]
  );

  // Motor de Auto-Abastecimento Inteligente:
  // Sempre que os cards pendentes do idioma selecionado atingirem o limite configurado, a IA gera novos cards sozinha.
  useEffect(() => {
    if (!aiConfig.autoRefillEnabled || isGenerating) return;

    const pendingCount = cards.filter((c) => c.language === selectedLang && !c.mastered).length;
    const lockKey = `${selectedLang}-${pendingCount}`;

    if (pendingCount <= aiConfig.autoRefillThreshold && !autoRefillLockRef.current[lockKey]) {
      autoRefillLockRef.current[lockKey] = true;
      triggerGeneration(selectedLang, 4, undefined, true).finally(() => {
        setTimeout(() => {
          autoRefillLockRef.current[lockKey] = false;
        }, 5000);
      });
    }
  }, [cards, selectedLang, aiConfig.autoRefillEnabled, aiConfig.autoRefillThreshold, isGenerating, triggerGeneration]);

  const handleSelectLanguage = (code: LanguageCode) => {
    setSelectedLang(code);
    setActiveCardIndex(0);
    setIsFlipped(false);
    setErrorMsg(null);
  };

  const speakText = (text: string, langCode: LanguageCode) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = LANGUAGES[langCode].speechLang;
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  };

  const toggleMastered = (cardId: string) => {
    setCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, mastered: !c.mastered } : c))
    );
    setIsFlipped(false);
    setActiveCardIndex((prev) => (prev >= visibleCards.length - 1 ? 0 : prev));
  };

  const deleteCard = (cardId: string) => {
    setCards((prev) => prev.filter((c) => c.id !== cardId));
    setIsFlipped(false);
    setActiveCardIndex(0);
  };

  const handleManualGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    triggerGeneration(selectedLang, 4, customTopic, false);
    setCustomTopic('');
  };

  const currentLangObj = LANGUAGES[selectedLang];

  return (
    <div className="min-h-screen bg-[#080B12] text-slate-100 flex flex-col">
      {/* Top Navbar */}
      <header className="border-b border-slate-800/80 bg-[#0B0F19]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-semibold text-base tracking-tight text-white flex items-center gap-2">
                Polyglot AI
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  Auto-Feed Ativo
                </span>
              </h1>
              <p className="text-xs text-slate-400 hidden sm:block">
                Imersão em Inglês, Japonês, Espanhol e Italiano abastecida por IA
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden md:flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300">
              <Bot className="w-3.5 h-3.5 text-indigo-400" />
              <span>{aiConfig.apiKey ? `API: ${aiConfig.model}` : 'Modo Offline (Sem API Key)'}</span>
            </div>
            <button
              onClick={() => setShowSettings(true)}
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 transition-colors flex items-center gap-2 text-xs font-medium"
              title="Configurar Motor de IA"
            >
              <Settings className="w-4 h-4" />
              <span className="hidden sm:inline">Motor IA</span>
            </button>
          </div>
        </div>
      </header>

      {/* Banner de Status do Auto-Abastecimento */}
      {autoFeedStatus && (
        <div className="bg-indigo-950/70 border-b border-indigo-500/30 px-4 py-2 text-center text-xs text-indigo-200 flex items-center justify-center gap-2">
          <RefreshCw className={`w-3.5 h-3.5 text-indigo-400 ${isGenerating ? 'animate-spin' : ''}`} />
          <span>{autoFeedStatus}</span>
        </div>
      )}

      {errorMsg && (
        <div className="bg-rose-950/70 border-b border-rose-500/30 px-4 py-2.5 text-xs text-rose-200 flex items-center justify-between max-w-5xl mx-auto w-full mt-3 rounded-xl">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="text-rose-300 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 space-y-6">
        {/* Seletor de Idiomas (EN, JA, ES, IT) */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(Object.keys(LANGUAGES) as LanguageCode[]).map((code) => {
            const lang = LANGUAGES[code];
            const total = cards.filter((c) => c.language === code).length;
            const pending = cards.filter((c) => c.language === code && !c.mastered).length;
            const isSelected = selectedLang === code;

            return (
              <button
                key={code}
                onClick={() => handleSelectLanguage(code)}
                className={`p-3.5 rounded-2xl border text-left transition-all ${
                  isSelected
                    ? 'bg-[#111726] border-indigo-500/60 shadow-lg shadow-indigo-950/30'
                    : 'bg-[#0C101B] border-slate-800/80 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-2xl">{lang.flag}</span>
                  <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${lang.badgeBg}`}>
                    {pending} pendentes
                  </span>
                </div>
                <div className="font-semibold text-sm text-white">{lang.name}</div>
                <div className="text-xs text-slate-400 flex items-center justify-between mt-0.5">
                  <span>{lang.nativeName}</span>
                  <span>{total} total</span>
                </div>
              </button>
            );
          })}
        </section>

        {/* Barra de Controles e Geração Sob Demanda */}
        <section className="bg-[#0C101B] border border-slate-800/80 rounded-2xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setFilterMode('pending');
                setActiveCardIndex(0);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                filterMode === 'pending'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              Para Estudar ({pendingCards.length})
            </button>
            <button
              onClick={() => {
                setFilterMode('all');
                setActiveCardIndex(0);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                filterMode === 'all'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              Todos ({langCards.length})
            </button>
          </div>

          <form onSubmit={handleManualGenerate} className="flex flex-1 max-w-md items-center gap-2">
            <input
              type="text"
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              placeholder={`Novo tema em ${currentLangObj.name} (ex: viagens, gírias)...`}
              className="flex-1 bg-slate-900/90 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={isGenerating}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              {isGenerating ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>Abastecer IA</span>
            </button>
          </form>
        </section>

        {/* Área Principal do Flashcard Interativo */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            {currentCard ? (
              <div className="bg-[#0E1320] border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl relative min-h-[340px] flex flex-col justify-between">
                {/* Cabeçalho do Card */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-xs font-medium px-2.5 py-1 rounded-lg border ${currentLangObj.badgeBg}`}>
                      {currentLangObj.flag} {currentCard.topic}
                    </span>
                    <span className="text-xs px-2.5 py-1 rounded-lg bg-slate-900 text-slate-400 border border-slate-800">
                      {currentCard.level}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => speakText(currentCard.front, currentCard.language)}
                      className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 transition-colors"
                      title="Ouvir pronúncia"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => deleteCard(currentCard.id)}
                      className="p-2 rounded-xl bg-slate-900 hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 border border-slate-800 transition-colors"
                      title="Remover card"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Conteúdo Frente / Verso */}
                <div
                  onClick={() => setIsFlipped(!isFlipped)}
                  className="my-6 cursor-pointer select-none space-y-4"
                >
                  {!isFlipped ? (
                    <div className="text-center py-8 space-y-3">
                      <div className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
                        {currentCard.front}
                      </div>
                      {currentCard.reading && (
                        <div className="text-sm text-indigo-300/90 font-mono">
                          {currentCard.reading}
                        </div>
                      )}
                      <p className="text-xs text-slate-500 pt-4">
                        Clique no card para revelar tradução, exemplo e macete
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4 animate-fadeIn">
                      <div>
                        <div className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
                          Significado
                        </div>
                        <div className="text-lg sm:text-xl font-semibold text-white mt-0.5">
                          {currentCard.back}
                        </div>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800/90 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] uppercase tracking-wider text-indigo-400 font-semibold">
                            Exemplo em Contexto
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              speakText(currentCard.exampleOriginal, currentCard.language);
                            }}
                            className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
                          >
                            <Volume2 className="w-3.5 h-3.5" /> Ouvir frase
                          </button>
                        </div>
                        <p className="text-sm font-medium text-slate-100">
                          {currentCard.exampleOriginal}
                        </p>
                        <p className="text-xs text-slate-400">
                          {currentCard.exampleTranslation}
                        </p>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-amber-500/5 border border-amber-500/20">
                        <div className="text-[11px] uppercase tracking-wider text-amber-400 font-semibold mb-1 flex items-center gap-1">
                          <Zap className="w-3.5 h-3.5" /> Macete / Curiosidade
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {currentCard.mnemonicOrTip}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Rodapé de Ações do Card */}
                <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-800/80">
                  <button
                    onClick={() => setIsFlipped(!isFlipped)}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 flex items-center gap-2 transition-colors"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>{isFlipped ? 'Ver Frente' : 'Virar Card'}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setIsFlipped(false);
                        setActiveCardIndex((prev) => (prev + 1) % visibleCards.length);
                      }}
                      className="px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-300 transition-colors"
                    >
                      Próximo
                    </button>
                    <button
                      onClick={() => toggleMastered(currentCard.id)}
                      className={`px-4 py-2.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors ${
                        currentCard.mastered
                          ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{currentCard.mastered ? 'Revisar Novamente' : 'Dominado'}</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-[#0E1320] border border-slate-800 rounded-3xl p-10 text-center space-y-4">
                <BookOpen className="w-10 h-10 text-indigo-400 mx-auto" />
                <h3 className="text-base font-semibold text-white">
                  Trilha concluída por enquanto!
                </h3>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  {isGenerating
                    ? 'A IA está gerando uma nova remessa de flashcards agora mesmo...'
                    : 'Clique abaixo para gerar uma nova remessa de cards automaticamente.'}
                </p>
                <button
                  onClick={() => triggerGeneration(selectedLang, 4)}
                  disabled={isGenerating}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center gap-2"
                >
                  <RefreshCw className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
                  <span>Gerar Novos Cards Agora</span>
                </button>
              </div>
            )}
          </div>

          {/* Lista Lateral do Baralho Atual */}
          <div className="lg:col-span-5 bg-[#0C101B] border border-slate-800/80 rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <span>Fila de {currentLangObj.name}</span>
                <span className="text-xs font-normal text-slate-400">
                  ({visibleCards.length})
                </span>
              </h2>
              <span className="text-[11px] text-slate-500">
                Auto-refill ≤ {aiConfig.autoRefillThreshold} cards
              </span>
            </div>

            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {visibleCards.map((card, idx) => {
                const isCurrent = currentCard?.id === card.id;
                return (
                  <button
                    key={card.id}
                    onClick={() => {
                      setActiveCardIndex(idx);
                      setIsFlipped(false);
                    }}
                    className={`w-full text-left p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                      isCurrent
                        ? 'bg-indigo-950/30 border-indigo-500/50'
                        : 'bg-[#090D16] border-slate-800/70 hover:border-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-100 truncate">
                        {card.front}
                      </div>
                      <div className="text-xs text-slate-400 truncate mt-0.5">
                        {card.back}
                      </div>
                    </div>
                    {card.mastered && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Modal de Configuração do Motor de IA */}
      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0E1320] border border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-indigo-400" />
                <h2 className="font-semibold text-base text-white">
                  Configurar Auto-Abastecimento IA
                </h2>
              </div>
              <button
                onClick={() => setShowSettings(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1.5">Provedor de IA</label>
                <select
                  value={aiConfig.provider}
                  onChange={(e) =>
                    setAiConfig({
                      ...aiConfig,
                      provider: e.target.value as AIConfig['provider'],
                      model: e.target.value === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini',
                    })
                  }
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-slate-100 focus:outline-none focus:border-indigo-500"
                >
                  <option value="gemini">Google Gemini API (Recomendado)</option>
                  <option value="openai-compatible">OpenAI / Groq / OpenRouter / Ollama</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1.5">
                  Chave da API (salva apenas no seu navegador)
                </label>
                <input
                  type="password"
                  value={aiConfig.apiKey}
                  onChange={(e) => setAiConfig({ ...aiConfig, apiKey: e.target.value })}
                  placeholder={aiConfig.provider === 'gemini' ? 'AIzaSy...' : 'sk-...'}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-slate-100 focus:outline-none focus:border-indigo-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Se ficar vazio, o app usa o gerador local de demonstração.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1.5">Modelo</label>
                  <input
                    type="text"
                    value={aiConfig.model}
                    onChange={(e) => setAiConfig({ ...aiConfig, model: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1.5">
                    Gatilho Auto-Refill
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={aiConfig.autoRefillThreshold}
                    onChange={(e) =>
                      setAiConfig({
                        ...aiConfig,
                        autoRefillThreshold: Number(e.target.value),
                      })
                    }
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {aiConfig.provider === 'openai-compatible' && (
                <div>
                  <label className="block text-slate-300 font-medium mb-1.5">Base URL</label>
                  <input
                    type="text"
                    value={aiConfig.baseUrl || ''}
                    onChange={(e) => setAiConfig({ ...aiConfig, baseUrl: e.target.value })}
                    placeholder="https://api.openai.com/v1"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              )}

              <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiConfig.autoRefillEnabled}
                  onChange={(e) =>
                    setAiConfig({ ...aiConfig, autoRefillEnabled: e.target.checked })
                  }
                  className="rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-slate-200">
                  Abastecer novos cards automaticamente quando a fila estiver baixa
                </span>
              </label>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setShowSettings(false)}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors"
              >
                Salvar Configurações
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
