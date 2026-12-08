import React, { useState } from 'react';
import {
  Cpu,
  Plus,
  Check,
  Trash2,
  RotateCcw,
  KeyRound,
  UserCheck,
  Gift,
  ExternalLink,
} from 'lucide-react';
import { apiRequest } from '../api';
import type { UserModel } from '../types';

interface ModelsViewProps {
  models: UserModel[];
  onRefresh: () => void;
}

const API_PRESETS = [
  { label: 'DeepSeek API', provider: 'deepseek', base_url: 'https://api.deepseek.com/v1', model_id: 'deepseek-chat', quota: 1000000 },
  { label: 'OpenAI API', provider: 'openai', base_url: 'https://api.openai.com/v1', model_id: 'gpt-4o-mini', quota: 500000 },
  { label: '通义千问 API', provider: 'qwen', base_url: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model_id: 'qwen-plus', quota: 1000000 },
  { label: '智谱 GLM API', provider: 'zhipu', base_url: 'https://open.bigmodel.cn/api/paas/v4', model_id: 'glm-4-flash', quota: 1000000 },
  { label: '本地 Ollama', provider: 'ollama', base_url: 'http://127.0.0.1:11434/v1', model_id: 'qwen2.5-math:7b', quota: 5000000 },
];

const ACCOUNT_PRESETS = [
  { label: 'DeepSeek 网页版', provider: 'deepseek-web', model_id: 'DeepSeek-R1', web_url: 'https://chat.deepseek.com', plan: '网页免费额度', msgs: 50 },
  { label: 'ChatGPT 账号', provider: 'chatgpt-web', model_id: 'GPT-4o / o3', web_url: 'https://chatgpt.com', plan: 'Plus 订阅', msgs: 80 },
  { label: 'Claude 账号', provider: 'claude-web', model_id: 'Claude Sonnet', web_url: 'https://claude.ai', plan: 'Pro 订阅', msgs: 45 },
  { label: 'Gemini 账号', provider: 'gemini-web', model_id: 'Gemini Pro', web_url: 'https://gemini.google.com', plan: 'Google 账号额度', msgs: 100 },
  { label: 'Kimi 账号', provider: 'kimi-web', model_id: 'Kimi 数学版', web_url: 'https://kimi.moonshot.cn', plan: '网页账号额度', msgs: 100 },
  { label: '豆包账号', provider: 'doubao-web', model_id: '豆包大模型', web_url: 'https://www.doubao.com', plan: '网页账号额度', msgs: 100 },
];

export const ModelsView: React.FC<ModelsViewProps> = ({ models, onRefresh }) => {
  const [authMode, setAuthMode] = useState<'api' | 'account'>('api');
  const [name, setName] = useState('');
  const [provider, setProvider] = useState('deepseek');
  const [baseUrl, setBaseUrl] = useState('https://api.deepseek.com/v1');
  const [apiKey, setApiKey] = useState('');
  const [modelId, setModelId] = useState('deepseek-chat');
  const [accountIdentifier, setAccountIdentifier] = useState('');
  const [planName, setPlanName] = useState('网页免费额度');
  const [webUrl, setWebUrl] = useState('https://chat.deepseek.com');
  const [quotaTokens, setQuotaTokens] = useState(1000000);
  const [quotaMessages, setQuotaMessages] = useState(50);
  const [setDefault, setSetDefault] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      await apiRequest('/api/models', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim() || (authMode === 'api' ? `${provider} (${modelId})` : `${provider} 网页账号`),
          provider,
          auth_type: authMode,
          base_url: authMode === 'api' ? baseUrl : '',
          api_key: authMode === 'api' ? apiKey : '',
          model_id: modelId,
          account_identifier: accountIdentifier,
          plan_name: planName,
          web_url: webUrl,
          quota_unit: authMode === 'account' ? 'messages' : 'tokens',
          quota_limit_tokens: quotaTokens,
          quota_limit_messages: quotaMessages,
          is_default: setDefault,
        }),
      });
      setName('');
      setApiKey('');
      setMsg('模型已添加并生效！');
      onRefresh();
    } catch (err: any) {
      setMsg(err.message || '添加失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-[#0d1528] to-[#13112e] border border-emerald-500/25 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5">
            <Gift className="w-4 h-4" /> 新账号免费 AI 提问额度 + 自由接入任意大模型
          </div>
          <h2 className="text-xl font-bold text-white">模型与提问额度管理</h2>
          <p className="text-xs text-slate-400">
            每个新注册账号默认获赠 30 次免费 AI 数学提问（每通关 5 关再赠 +5 次）；也支持随时接入自己的 OpenAI 兼容 API 或网页订阅账号。
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Existing Models */}
        <div className="lg:col-span-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-400" /> 我的已配置模型 ({models.length})
          </h3>
          {models.map((m) => (
            <div
              key={m.id}
              className={`p-4 rounded-2xl border space-y-3 ${
                m.is_default ? 'bg-cyan-500/10 border-cyan-500/50' : 'bg-[#0d1322]/90 border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-white">{m.name}</span>
                    {m.is_default && (
                      <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-500 text-slate-950 font-semibold">
                        默认使用
                      </span>
                    )}
                    {m.is_builtin && (
                      <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        新账号免费福利
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 mt-1 font-mono truncate">
                    {m.auth_type === 'account'
                      ? `${m.account_identifier || '已绑定账号'} · ${m.plan_name}`
                      : m.model_id}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {!m.is_default && (
                    <button
                      onClick={() => apiRequest(`/api/models/${m.id}/default`, { method: 'POST' }).then(onRefresh)}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-cyan-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3 h-3" /> 设为默认
                    </button>
                  )}
                  <button
                    onClick={() => apiRequest(`/api/models/${m.id}/reset-quota`, { method: 'POST' }).then(onRefresh)}
                    title="重置已用计数"
                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-400 hover:text-amber-300 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  {!m.is_builtin && (
                    <button
                      onClick={() => apiRequest(`/api/models/${m.id}`, { method: 'DELETE' }).then(onRefresh)}
                      title="删除模型"
                      className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>
                    {m.quota_unit === 'messages'
                      ? `剩余 ${m.remaining_messages} 次 / 共 ${m.quota_limit_messages} 次（已用 ${m.used_requests} 次）`
                      : `已用 ${m.used_tokens.toLocaleString()} / ${m.quota_limit_tokens.toLocaleString()} Tokens`}
                  </span>
                  <span className="font-mono text-cyan-300">{Math.max(0, 100 - m.usage_percent).toFixed(0)}% 剩余</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400"
                    style={{ width: `${Math.max(4, 100 - m.usage_percent)}%` }}
                  />
                </div>
              </div>

              {m.web_url && (
                <a
                  href={m.web_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-violet-300 hover:text-violet-200"
                >
                  打开网页端 <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          ))}
        </div>

        {/* Add New Model Form */}
        <div className="lg:col-span-6 rounded-2xl bg-[#0d1322]/90 border border-slate-800/90 p-5 space-y-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-cyan-400" /> 添加外部 AI 模型
          </h3>

          <div className="flex gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => setAuthMode('api')}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                authMode === 'api' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" /> API Key 接入
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('account')}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                authMode === 'account' ? 'bg-violet-500 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" /> 网页账号额度
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {authMode === 'api'
              ? API_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setName(p.label);
                      setProvider(p.provider);
                      setBaseUrl(p.base_url);
                      setModelId(p.model_id);
                      setQuotaTokens(p.quota);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-cyan-300 cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))
              : ACCOUNT_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setName(p.label);
                      setProvider(p.provider);
                      setModelId(p.model_id);
                      setWebUrl(p.web_url);
                      setPlanName(p.plan);
                      setQuotaMessages(p.msgs);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-violet-300 cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
          </div>

          <form onSubmit={handleAdd} className="space-y-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="模型显示名称（如 DeepSeek 数学推导）"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
            />
            {authMode === 'api' ? (
              <>
                <input
                  type="text"
                  required
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="Base URL（如 https://api.deepseek.com/v1）"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono focus:outline-none focus:border-cyan-500"
                />
                <input
                  type="text"
                  required
                  value={modelId}
                  onChange={(e) => setModelId(e.target.value)}
                  placeholder="Model ID（如 deepseek-chat / gpt-4o-mini）"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono focus:outline-none focus:border-cyan-500"
                />
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="API Key（本地 Ollama 可留空）"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono focus:outline-none focus:border-cyan-500"
                />
              </>
            ) : (
              <>
                <input
                  type="text"
                  value={accountIdentifier}
                  onChange={(e) => setAccountIdentifier(e.target.value)}
                  placeholder="账号备注（如 个人邮箱 / Plus 账号）"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
                />
                <input
                  type="text"
                  value={webUrl}
                  onChange={(e) => setWebUrl(e.target.value)}
                  placeholder="网页端地址（如 https://chat.deepseek.com）"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono focus:outline-none focus:border-cyan-500"
                />
                <input
                  type="number"
                  min={1}
                  value={quotaMessages}
                  onChange={(e) => setQuotaMessages(Number(e.target.value))}
                  placeholder="周期提问次数上限"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono focus:outline-none focus:border-cyan-500"
                />
              </>
            )}

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={setDefault}
                onChange={(e) => setSetDefault(e.target.checked)}
                className="accent-cyan-500"
              />
              添加后立即设为默认辅导模型
            </label>

            {msg && <div className="text-xs text-cyan-300">{msg}</div>}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-white font-semibold text-xs cursor-pointer"
            >
              {saving ? '保存中...' : '保存并启用该模型'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
