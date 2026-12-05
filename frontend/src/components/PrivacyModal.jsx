import React from 'react';
import { ShieldCheck, Lock, EyeOff, FileCheck2, X } from 'lucide-react';

export default function PrivacyModal({ open, onClose }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Aviso de Privacidade e Conformidade LGPD
              </h2>
              <p className="text-xs text-slate-500">
                Lei Geral de Proteção de Dados (Lei nº 13.709/2018)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Fechar aviso de privacidade"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6 text-sm text-slate-700">
          <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4">
            <p className="font-semibold text-teal-900">
              Princípio da Minimização de Dados (Art. 6º, III)
            </p>
            <p className="mt-1 text-teal-800">
              Coletamos apenas o estritamente necessário para organizar a fila hospitalar com
              segurança clínica: <strong>nome ou iniciais</strong>,{' '}
              <strong>CPF mascarado automaticamente</strong> (<code className="font-mono">***.***.XXX-XX</code>) ou ID de prontuário e a{' '}
              <strong>classificação de risco</strong>.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <EyeOff className="h-4 w-4 text-sky-600" />
                Painel Público Anonimizado
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Em telas públicas e consultas sem login, nunca exibimos nome completo, documento
                ou observações de triagem — apenas o <strong>código da senha</strong> e as{' '}
                <strong>iniciais</strong>.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <Lock className="h-4 w-4 text-sky-600" />
                Controle de Acesso (RBAC)
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Apenas <strong>Profissionais de Saúde</strong> autenticados operam triagem e
                chamadas. Indicadores gerenciais, histórico completo e logs ficam restritos ao{' '}
                <strong>Administrador</strong>.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <FileCheck2 className="h-4 w-4 text-sky-600" />
              Finalidade, Rastreabilidade e Direitos do Titular
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-600">
              <li>
                <strong>Finalidade:</strong> Tutela da saúde e priorização assistencial (Art. 7º, VIII).
              </li>
              <li>
                <strong>Auditoria:</strong> Todos os acessos, emissões, chamadas e alterações de
                status são registrados com usuário, data e hora para fiscalização interna.
              </li>
              <li>
                <strong>Direitos:</strong> O paciente pode solicitar confirmação, correção ou
                esclarecimentos diretamente na recepção da unidade.
              </li>
            </ul>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-200 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-sky-600 px-5 py-2 text-sm font-semibold text-white hover:bg-sky-700"
          >
            Entendi
          </button>
        </div>
      </div>
    </div>
  );
}
