import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, Trash2, Sparkles, SlidersHorizontal, Zap, ExternalLink, Copy, Check, ImagePlus } from 'lucide-react';
import { apiRequest, getToken } from '../api';
import type { ChatMessage, CourseSlug, UserModel } from '../types';
import { MathText } from './MathText';

interface AiTutorPanelProps {
  models: UserModel[];
  selectedModelId: number | null;
  onSelectModel: (id: number) => void;
  onModelUpdated: (model: UserModel) => void;
  onOpenModelManager: () => void;
  onOpenQuests?: () => void;
  courseSlug?: CourseSlug;
  levelId?: number;
  userAnswer?: string;
  compact?: boolean;
}

function renderMessageContent(text: string) {
  const segments = text.split(/(```[\s\S]*?```)/g);
  return segments.map((seg, idx) => {
    if (seg.startsWith('```') && seg.endsWith('```')) {
      const inner = seg.slice(3, -3).replace(/^[a-zA-Z0-9_-]*\n/, '');
      return (
        <pre
          key={idx}
          className="my-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-cyan-200 overflow-x-auto font-mono leading-relaxed"
        >
          <code>{inner}</code>
        </pre>
      );
    }
    const lines = seg.split('\n');
    return (
      <span key={idx}>
        {lines.map((line, lineIdx) => {
          const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
          return (
            <React.Fragment key={lineIdx}>
              {parts.map((part, pIdx) => {
                if (part.startsWith('**') && part.endsWith('**')) {
                  return (
                    <strong key={pIdx} className="font-semibold text-white">
                      <MathText text={part.slice(2, -2)} />
                    </strong>
                  );
                }
                if (part.startsWith('`') && part.endsWith('`')) {
                  return (
                    <code
                      key={pIdx}
                      className="px-1 py-0.5 rounded bg-slate-950 text-cyan-300 font-mono text-[11px]"
                    >
                      {part.slice(1, -1)}
                    </code>
                  );
                }
                return <MathText key={pIdx} text={part} />;
              })}
              {lineIdx < lines.length - 1 && '\n'}
            </React.Fragment>
          );
        })}
      </span>
    );
  });
}

export const AiTutorPanel: React.FC<AiTutorPanelProps> = ({
  models,
  selectedModelId,
  onSelectModel,
  onModelUpdated,
  onOpenModelManager,
  onOpenQuests,
  courseSlug,
  levelId,
  userAnswer,
  compact = false,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const activeModel = models.find((m) => m.id === selectedModelId) || models[0] || null;

  useEffect(() => {
    const query = levelId !== undefined ? `?level_id=${levelId}` : '';
    apiRequest<{ messages: ChatMessage[] }>(`/api/ai/history${query}`)
      .then((res) => setMessages(res.messages))
      .catch(() => {});
  }, [levelId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setError('');
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: trimmed }]);
    setSending(true);

    try {
      const res = await apiRequest<{
        reply: string;
        tokens_used: number;
        handoff_url?: string;
        handoff_prompt?: string;
        model: UserModel;
      }>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          model_id_ref: activeModel?.id ?? null,
          level_id: levelId ?? null,
          course_slug: courseSlug ?? null,
          user_answer: userAnswer ?? null,
        }),
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.reply,
          tokens_used: res.tokens_used,
          handoff_url: res.handoff_url,
          handoff_prompt: res.handoff_prompt,
        },
      ]);
      onModelUpdated(res.model);
    } catch (err: any) {
      setError(err.message || '模型调用失败');
    } finally {
      setSending(false);
    }
  };

  const sendImageQuestion = async (file: File) => {
    if (sending) return;
    setError('');
    const promptText = input.trim() || '请帮我识别图片里的数学题，并用通俗易懂的步骤详细讲解思路。';
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: `📷 [已上传题目图片] ${promptText}` }]);
    setSending(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('question', promptText);
      if (activeModel?.id) formData.append('model_id_ref', String(activeModel.id));
      if (levelId !== undefined) formData.append('level_id', String(levelId));
      if (courseSlug) formData.append('course_slug', courseSlug);
      const token = getToken();
      const res = await fetch('/api/ai/chat-image', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.detail || '图片提问失败');
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.reply,
          tokens_used: data.tokens_used,
          handoff_url: data.handoff_url,
          handoff_prompt: data.handoff_prompt,
        },
      ]);
      if (data.model) onModelUpdated(data.model);
    } catch (err: any) {
      setError(err.message || '图片提问失败');
    } finally {
      setSending(false);
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  };

  const handleClear = async () => {
    const query = levelId !== undefined ? `?level_id=${levelId}` : '';
    await apiRequest(`/api/ai/history${query}`, { method: 'DELETE' }).catch(() => {});
    setMessages([]);
  };

  const quickPrompts = levelId
    ? ['给我分步思路提示', '帮我检查当前答案', '给我完整推导解析']
    : [
        'ε-δ 极限证明怎么写？',
        '二次曲线不变量怎么分类？',
        '二阶常系数微分方程通解公式？',
        '格林公式和高斯公式怎么区分？',
      ];

  return (
    <div className="flex flex-col h-full rounded-2xl bg-[#0d1322]/90 border border-slate-800/90 overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-800/80 bg-slate-950/60 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-cyan-500/20 to-violet-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div className="truncate">
            <div className="text-sm font-semibold text-white truncate">
              {levelId ? '关卡 AI 数学导师' : 'AI 数学答疑终端'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <select
            value={activeModel?.id ?? ''}
            onChange={(e) => onSelectModel(Number(e.target.value))}
            className="max-w-[175px] text-xs px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-cyan-300 focus:outline-none focus:border-cyan-500"
          >
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onOpenModelManager}
            title="管理/添加任意模型"
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-cyan-300 transition cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClear}
            title="清空对话"
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-400 hover:text-rose-300 transition cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Live Quota Strip */}
      {activeModel && (
        <div className="px-4 py-2 bg-slate-950/40 border-b border-slate-800/60 flex items-center justify-between gap-3 text-[11px]">
          <div className="flex items-center gap-1.5 text-slate-400 truncate">
            <Zap className="w-3 h-3 text-amber-400 shrink-0" />
            {activeModel.quota_unit === 'messages' ? (
              <span className="truncate">
                {activeModel.is_builtin ? '免费提问额度' : '账号额度'}：剩余{' '}
                <strong className="text-emerald-300">{activeModel.remaining_messages}</strong> /{' '}
                {activeModel.quota_limit_messages} 次（已用 {activeModel.used_requests} 次）
              </span>
            ) : (
              <span className="truncate">
                额度：已用 <strong className="text-slate-200">{activeModel.used_tokens.toLocaleString()}</strong> /{' '}
                {activeModel.quota_limit_tokens.toLocaleString()} Tokens
              </span>
            )}
          </div>
          <div className="w-24 h-1.5 rounded-full bg-slate-800 overflow-hidden shrink-0">
            <div
              className={`h-full rounded-full transition-all ${
                activeModel.usage_percent > 85
                  ? 'bg-rose-500'
                  : activeModel.usage_percent > 60
                  ? 'bg-amber-400'
                  : 'bg-gradient-to-r from-emerald-400 to-cyan-400'
              }`}
              style={{ width: `${Math.max(4, 100 - activeModel.usage_percent)}%` }}
            />
          </div>
        </div>
      )}

      {/* Messages */}
      <div className={`flex-1 overflow-y-auto p-4 space-y-3 ${compact ? 'max-h-[340px]' : ''}`}>
        {messages.length === 0 && (
          <div className="py-6 text-center space-y-3">
            <div className="w-10 h-10 mx-auto rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
              {levelId
                ? '解题卡壳了？我会自动读取当前数学题目与你的作答，给出定理提示与分步引导。'
                : '随时向我提问数学分析、解析几何或高等数学定理与解题思路。新账号赠送 30 次免费提问！'}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap break-words ${
                m.role === 'user'
                  ? 'bg-gradient-to-r from-cyan-600 to-violet-600 text-white rounded-br-sm'
                  : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-bl-sm'
              }`}
            >
              {m.role === 'assistant' ? renderMessageContent(m.content) : m.content}
              {m.role === 'assistant' && m.handoff_url && (
                <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (m.handoff_prompt) {
                        navigator.clipboard?.writeText(m.handoff_prompt).catch(() => {});
                        setCopiedIdx(i);
                        setTimeout(() => setCopiedIdx(null), 2000);
                      }
                      window.open(m.handoff_url, '_blank', 'noopener,noreferrer');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-violet-500 to-cyan-500 text-white text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedIdx === i ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedIdx === i ? '已复制并打开网页端' : '复制题目上下文并前往网页端'}
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex justify-start">
            <div className="px-3.5 py-2.5 rounded-2xl bg-slate-900 border border-slate-800 text-xs text-cyan-300 animate-pulse">
              AI 数学导师正在推导...
            </div>
          </div>
        )}

        {error && (
          <div className="px-3 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs space-y-2">
            <div>{error}</div>
            {error.includes('用完') && (
              <div className="flex flex-wrap gap-2 pt-0.5">
                {onOpenQuests && (
                  <button
                    type="button"
                    onClick={onOpenQuests}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 text-[11px] font-semibold cursor-pointer"
                  >
                    去完成学习任务免费领次数 →
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenModelManager}
                  className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-200 text-[11px] font-medium cursor-pointer"
                >
                  接入自有大模型
                </button>
              </div>
            )}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Prompts */}
      <div className="px-3 pt-2 flex flex-wrap gap-1.5 border-t border-slate-800/60 bg-slate-950/30">
        {quickPrompts.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => sendMessage(p)}
            disabled={sending}
            className="text-[11px] px-2.5 py-1 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-cyan-300 transition cursor-pointer"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Input + Photo-Ask */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="p-3 bg-slate-950/60 flex items-center gap-2"
      >
        <input
          ref={imageInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/bmp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) sendImageQuestion(file);
          }}
          className="hidden"
        />
        <button
          type="button"
          disabled={sending}
          onClick={() => imageInputRef.current?.click()}
          title="拍照 / 上传数学题图片问 AI"
          className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 hover:text-cyan-200 transition disabled:opacity-40 cursor-pointer shrink-0"
        >
          <ImagePlus className="w-4 h-4" />
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="输入数学问题，或点左侧图标传图问 AI..."
          className="flex-1 px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs flex items-center gap-1 transition disabled:opacity-40 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          发送
        </button>
      </form>
    </div>
  );
};
