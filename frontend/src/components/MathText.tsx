import React, { useMemo } from 'react';
import katex from 'katex';

interface MathTextProps {
  text: string;
  block?: boolean;
  className?: string;
}

/**
 * Convert plain-text textbook formula notation (like ∫_0^1 x² dx, Σ_{n=1}^{∞} 1/n^p, lim_{x→0})
 * into clean LaTeX for KaTeX rendering.
 */
function toLatex(expr: string): string {
  let s = expr.trim();
  const supMap: Record<string, string> = {
    '⁰': '^0', '¹': '^1', '²': '^2', '³': '^3', '⁴': '^4',
    '⁵': '^5', '⁶': '^6', '⁷': '^7', '⁸': '^8', '⁹': '^9',
    'ⁿ': '^n', '⁻': '^{-}',
  };
  const subMap: Record<string, string> = {
    '₀': '_0', '₁': '_1', '₂': '_2', '₃': '_3', '₄': '_4',
    '₅': '_5', '₆': '_6', '₇': '_7', '₈': '_8', '₉': '_9',
  };
  for (const [k, v] of Object.entries(supMap)) s = s.replaceAll(k, v);
  for (const [k, v] of Object.entries(subMap)) s = s.replaceAll(k, v);

  s = s
    .replaceAll('∭', '\\iiint ')
    .replaceAll('∬', '\\iint ')
    .replaceAll('∮', '\\oint ')
    .replaceAll('∯', '\\oiint ')
    .replaceAll('∫', '\\int ')
    .replaceAll('Σ', '\\sum ')
    .replaceAll('∞', '\\infty ')
    .replaceAll('π', '\\pi ')
    .replaceAll('≤', '\\le ')
    .replaceAll('≥', '\\ge ')
    .replaceAll('≠', '\\ne ')
    .replaceAll('≡', '\\equiv ')
    .replaceAll('≈', '\\approx ')
    .replaceAll('±', '\\pm ')
    .replaceAll('×', '\\times ')
    .replaceAll('·', '\\cdot ')
    .replaceAll('→', '\\to ')
    .replaceAll('⇔', '\\Leftrightarrow ')
    .replaceAll('⇒', '\\Rightarrow ')
    .replaceAll('∀', '\\forall ')
    .replaceAll('∃', '\\exists ')
    .replaceAll('∈', '\\in ')
    .replaceAll('∉', '\\notin ')
    .replaceAll('⊥', '\\perp ')
    .replaceAll('∂', '\\partial ')
    .replaceAll('∇', '\\nabla ')
    .replaceAll('ε', '\\varepsilon ')
    .replaceAll('δ', '\\delta ')
    .replaceAll('ξ', '\\xi ')
    .replaceAll('λ', '\\lambda ')
    .replaceAll('θ', '\\theta ')
    .replaceAll('φ', '\\varphi ')
    .replaceAll('α', '\\alpha ')
    .replaceAll('β', '\\beta ')
    .replaceAll('Γ', '\\Gamma ')
    .replaceAll('Δ', '\\Delta ')
    .replaceAll('Φ', '\\Phi ')
    .replaceAll('Ω', '\\Omega ')
    .replaceAll('lim_', '\\lim_')
    .replace(/√\(([^)]+)\)/g, '\\sqrt{$1}')
    .replace(/√([a-zA-Z0-9\\]+)/g, '\\sqrt{$1}');

  // KaTeX doesn't support \oiint natively without macro; fallback gracefully to \iint
  s = s.replaceAll('\\oiint ', '\\iint ');
  return s;
}

function renderKatexSafe(latex: string, displayMode: boolean): string | null {
  try {
    return katex.renderToString(latex, {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch {
    return null;
  }
}

/**
 * Renders formula strings cleanly with KaTeX.
 * - When `block` is true (e.g. formula cards), converts textbook notation to KaTeX directly.
 * - When `block` is false (prose with inline $...$ or $$...$$), renders delimited math segments with KaTeX.
 */
export const MathText: React.FC<MathTextProps> = ({ text, block = false, className = '' }) => {
  const rendered = useMemo(() => {
    if (!text) return null;

    // Formula-card mode: if string has no long Chinese sentences, render entire formula with KaTeX
    if (block) {
      const cjkCount = (text.match(/[\u4e00-\u9fa5]/g) || []).length;
      if (cjkCount <= 6) {
        // Wrap short Chinese annotations in \text{...}
        const wrapped = text.replace(/([\u4e00-\u9fa5（）《》、，。：]+)/g, '\\text{$1}');
        const html = renderKatexSafe(toLatex(wrapped), false);
        if (html) {
          return <span dangerouslySetInnerHTML={{ __html: html }} />;
        }
      }
    }

    // Inline prose mode: split explicit $$...$$ and $...$ segments
    if (text.includes('$')) {
      const parts = text.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g);
      return parts.map((part, idx) => {
        if (part.startsWith('$$') && part.endsWith('$$')) {
          const html = renderKatexSafe(part.slice(2, -2).trim(), true);
          return html ? (
            <div key={idx} className="my-1.5 overflow-x-auto" dangerouslySetInnerHTML={{ __html: html }} />
          ) : (
            <span key={idx}>{part}</span>
          );
        }
        if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
          const html = renderKatexSafe(part.slice(1, -1).trim(), false);
          return html ? (
            <span key={idx} dangerouslySetInnerHTML={{ __html: html }} />
          ) : (
            <span key={idx}>{part}</span>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      });
    }

    // Auto-highlight math expressions inside prose containing ∫, Σ, lim_, √(, etc.
    const mathChunkRe =
      /((?:lim_\{[^}]+\}|(?:∬|∭|∮|∯|∫|Σ)(?:_\{?[^\s,，。；]+\}?)?(?:\^\{?[^\s,，。；]+\}?)?)\s*[a-zA-Z0-9()+\-*/^_²³⁴π√·.,{}|]+(?:\s*d[xyztsVθφr]+)?)/g;
    if (mathChunkRe.test(text)) {
      const parts = text.split(mathChunkRe);
      return parts.map((part, idx) => {
        if (idx % 2 === 1) {
          const html = renderKatexSafe(toLatex(part), false);
          if (html) {
            return (
              <span
                key={idx}
                className="inline-block px-1 align-middle text-cyan-100"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          }
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      });
    }

    return text;
  }, [text, block]);

  return <span className={className}>{rendered}</span>;
};
