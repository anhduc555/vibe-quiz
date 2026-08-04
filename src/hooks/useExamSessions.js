// ============================================================
//  useExamSessions.js  —  Phase 3: Results & Analytics
//  Lưu / đọc kết quả bài thi từ bảng exam_sessions.
// ============================================================

import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase, isSupabaseConfigured, supabaseConfigError } from '../lib/supabaseClient';

/** Lưu 1 phiên thi. Trả về row đã insert (có id để redirect tới /results/:id) */
export async function saveExamSession(payload) {
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData?.user?.id;
  if (!userId) throw new Error('Bạn cần đăng nhập để lưu kết quả.');

  const { data, error } = await supabase
    .from('exam_sessions')
    .insert([{ ...payload, user_id: userId }])
    .select()
    .single();

  if (error) {
    console.error('[useExamSessions] save error:', error);
    throw error;
  }
  return data;
}

/** Đọc 1 phiên thi theo id */
export async function fetchExamSession(id) {
  const { data, error } = await supabase
    .from('exam_sessions')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  return data;
}

/** Danh sách phiên thi của user hiện tại + analytics tổng hợp */
export function useExamSessions({ enabled = true, limit = 50 } = {}) {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading]   = useState(enabled);
  const [error, setError]       = useState(null);

  const fetchSessions = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setError({ message: supabaseConfigError?.reason || 'Supabase chưa được cấu hình.' });
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData?.user?.id) {
        setSessions([]);
        return;
      }
      const { data, error: qErr } = await supabase
        .from('exam_sessions')
        .select('*')
        .eq('user_id', userData.user.id)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (qErr) throw qErr;
      setSessions(data || []);
    } catch (err) {
      console.error('[useExamSessions] fetch error:', err);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [limit]);

  const deleteSession = useCallback(async (id) => {
    const { error: delErr } = await supabase.from('exam_sessions').delete().eq('id', id);
    if (delErr) throw delErr;
    setSessions(prev => prev.filter(s => s.id !== id));
  }, []);

  useEffect(() => {
    if (!enabled) { setLoading(false); return; }
    fetchSessions();
  }, [enabled, fetchSessions]);

  // ── Analytics ──────────────────────────────────────────────
  const analytics = useMemo(() => {
    if (sessions.length === 0) {
      return {
        attempts: 0, avgScore: 0, bestScore: 0,
        totalQuestions: 0, totalCorrect: 0, accuracy: 0,
        totalTime: 0, bySubject: [], trend: [],
      };
    }

    const attempts       = sessions.length;
    const totalQuestions = sessions.reduce((sum, s) => sum + (s.total_questions || 0), 0);
    const totalCorrect   = sessions.reduce((sum, s) => sum + (s.correct_count || 0), 0);
    const totalTime      = sessions.reduce((sum, s) => sum + (s.duration_seconds || 0), 0);
    const scores         = sessions.map(s => Number(s.score) || 0);

    // Gom theo môn
    const subjMap = new Map();
    for (const s of sessions) {
      const key = s.subject || 'All subjects';
      const cur = subjMap.get(key) || { subject: key, attempts: 0, correct: 0, total: 0 };
      cur.attempts += 1;
      cur.correct  += s.correct_count || 0;
      cur.total    += s.total_questions || 0;
      subjMap.set(key, cur);
    }
    const bySubject = [...subjMap.values()]
      .map(x => ({ ...x, accuracy: x.total ? Math.round((x.correct / x.total) * 100) : 0 }))
      .sort((a, b) => b.attempts - a.attempts);

    // Trend: 10 lần gần nhất, cũ → mới
    const trend = [...sessions]
      .slice(0, 10)
      .reverse()
      .map(s => ({ id: s.id, score: Number(s.score) || 0, created_at: s.created_at }));

    return {
      attempts,
      avgScore:  Math.round(scores.reduce((a, b) => a + b, 0) / attempts),
      bestScore: Math.round(Math.max(...scores)),
      totalQuestions,
      totalCorrect,
      accuracy: totalQuestions ? Math.round((totalCorrect / totalQuestions) * 100) : 0,
      totalTime,
      bySubject,
      trend,
    };
  }, [sessions]);

  return { sessions, loading, error, analytics, fetchSessions, deleteSession };
}