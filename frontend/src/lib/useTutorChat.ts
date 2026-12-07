import { useCallback, useState } from 'react';
import { api, ApiError, type StudyAssistantHistoryItem } from '../api/client';

export type TutorTurn = { role: 'user' | 'assistant'; text: string };

// Espelha ChatWithTutorUseCase.MaxMessageLength (backend) - so pra UX (contador); a validacao de verdade e do servidor.
export const TUTOR_MAX_MESSAGE_LENGTH = 600;

export type TutorChatFailure = { kind: 'limite' | 'erro'; message: string };

/**
 * Fase 119: conversa do aluno com o tutor sobre o texto da leitura. O transcript e LOCAL (nao persiste no backend, decisao do
 * dono): `turns` guarda tudo desde a ultima "Nova conversa", e o backend recebe so as ultimas trocas (ele clampa). A tela mostra
 * so a ultima fala do tutor e a ultima pergunta (desenho do Figma), nunca a lista.
 *
 * `context` e o texto da leitura. 429 (limite de uso) vira falha propria: nao e erro do tutor, o aluno so espera um instante.
 */
export function useTutorChat(courseId: string, context: string) {
  const [turns, setTurns] = useState<TutorTurn[]>([]);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<TutorChatFailure | null>(null);

  const send = useCallback(
    async (message: string): Promise<string | null> => {
      const trimmed = message.trim();
      if (!trimmed || sending) return null;

      const history: StudyAssistantHistoryItem[] = turns.map((t) => ({ fromUser: t.role === 'user', content: t.text }));
      setSending(true);
      setFailure(null);
      try {
        const result = await api.tutorChat(courseId, trimmed, context, history);
        setTurns((prev) => [...prev, { role: 'user', text: trimmed }, { role: 'assistant', text: result.reply }]);
        return result.reply;
      } catch (err) {
        if (err instanceof ApiError && err.status === 429) {
          setFailure({ kind: 'limite', message: 'Muitas mensagens em pouco tempo. Espere um instante.' });
        } else {
          setFailure({ kind: 'erro', message: err instanceof ApiError ? err.message : 'O tutor não respondeu agora. Tente de novo.' });
        }
        return null;
      } finally {
        setSending(false);
      }
    },
    [courseId, context, turns, sending],
  );

  const reset = useCallback(() => {
    setTurns([]);
    setFailure(null);
  }, []);

  const lastReply = [...turns].reverse().find((t) => t.role === 'assistant')?.text ?? null;
  const lastQuestion = [...turns].reverse().find((t) => t.role === 'user')?.text ?? null;

  return { lastReply, lastQuestion, sending, failure, setFailure, send, reset };
}
