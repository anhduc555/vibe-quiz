// ============================================================
//  useQuestions.js  —  Supabase CRUD + realtime + server-side filter
//  Phase 1 hoàn chỉnh.
// ============================================================

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { supabase, isSupabaseConfigured, supabaseConfigError } from '../lib/supabaseClient';
import { normalizeOptions } from '../lib/constants';
import { cropFor } from '../data/exam-crops';

/**
 * Chuẩn hoá một row từ DB về shape mà UI dùng.
 *
 * Ảnh đề bài: mỗi câu có hình đã được cắt riêng thành MỘT ảnh chứa
 * đúng hình/bảng + câu dẫn của chính câu đó (xem src/data/exam-crops.js,
 * sinh bởi scripts/crop_questions.py). Bản đồ tĩnh này được ưu tiên hơn
 * image_urls trong DB để web hiện ảnh đúng ngay cả khi chưa chạy
 * sql/images-exams.sql. Câu tự nhập tay (không thuộc bộ đề) giữ nguyên.
 */
function mapRow(row) {
  const crop = cropFor(row.exam_code, row.question_no);
  return {
    ...row,
    options:    normalizeOptions(row.options),
    image_urls: crop ? [crop.image] : normalizeOptions(row.image_urls),
    refs:       crop ? crop.refs    : normalizeOptions(row.refs),
  };
}

export function useQuestions(initialFilters = {}) {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);

  // Giữ filters mới nhất để realtime refetch đúng điều kiện
  const filtersRef = useRef(initialFilters);

  // ── 1. FETCH / READ (server-side filter) ───────────────────
  const fetchQuestions = useCallback(async (filters = {}) => {
    if (!isSupabaseConfigured) {
      setError({ message: supabaseConfigError?.reason || 'Supabase chưa được cấu hình.' });
      setLoading(false);
      return;
    }

    filtersRef.current = filters;
    setLoading(true);
    setError(null);

    try {
      let query = supabase
        .from('questions')
        .select('*')
        .order('created_at', { ascending: false });

      if (filters.subject)    query = query.eq('subject', filters.subject);
      if (filters.difficulty) query = query.eq('difficulty', filters.difficulty);
      if (filters.examCode)   query = query.eq('exam_code', filters.examCode);
      if (filters.search) {
        const term = filters.search.replace(/[%,]/g, ' ').trim();
        if (term) query = query.or(`question.ilike.%${term}%,chapter.ilike.%${term}%`);
      }
      if (filters.limit) query = query.limit(filters.limit);

      const { data, error: queryErr } = await query;
      if (queryErr) throw queryErr;

      setQuestions((data || []).map(mapRow));
    } catch (err) {
      console.error('[useQuestions] fetch error:', err);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  // ── 2. CREATE ──────────────────────────────────────────────
  const createQuestion = useCallback(async (newQuestion) => {
    const { data: userData } = await supabase.auth.getUser();

    const payload = {
      ...newQuestion,
      created_by: userData?.user?.id ?? null,
    };

    const { data, error: insertErr } = await supabase
      .from('questions')
      .insert([payload])
      .select()
      .single();

    if (insertErr) {
      console.error('[useQuestions] create error:', insertErr);
      throw insertErr;
    }

    setQuestions(prev => [mapRow(data), ...prev]);
    return mapRow(data);
  }, []);

  // ── 2b. CREATE MANY (import hàng loạt từ file) ─────────────
  const createQuestions = useCallback(async (rows, { chunkSize = 50 } = {}) => {
    if (!Array.isArray(rows) || rows.length === 0) return [];

    const { data: userData } = await supabase.auth.getUser();
    const createdBy = userData?.user?.id ?? null;
    const inserted = [];

    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize).map(r => ({ ...r, created_by: createdBy }));
      const { data, error: insertErr } = await supabase
        .from('questions')
        .insert(chunk)
        .select();

      if (insertErr) {
        console.error('[useQuestions] bulk create error:', insertErr);
        insertErr.insertedCount = inserted.length; // để UI báo số câu đã lưu được
        if (inserted.length) setQuestions(prev => [...inserted, ...prev]);
        throw insertErr;
      }
      inserted.push(...(data || []).map(mapRow));
    }

    setQuestions(prev => [...inserted, ...prev]);
    return inserted;
  }, []);

  // ── 3. UPDATE ──────────────────────────────────────────────
  const updateQuestion = useCallback(async (id, updates) => {
    const { data, error: updateErr } = await supabase
      .from('questions')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (updateErr) {
      console.error('[useQuestions] update error:', updateErr);
      throw updateErr;
    }

    setQuestions(prev => prev.map(q => (q.id === id ? mapRow(data) : q)));
    return mapRow(data);
  }, []);

  // ── 4. DELETE ──────────────────────────────────────────────
  const deleteQuestion = useCallback(async (id) => {
    const { error: deleteErr } = await supabase
      .from('questions')
      .delete()
      .eq('id', id);

    if (deleteErr) {
      console.error('[useQuestions] delete error:', deleteErr);
      throw deleteErr;
    }

    setQuestions(prev => prev.filter(q => q.id !== id));
  }, []);

  // ── 5. Mount: load + realtime channel ──────────────────────
  useEffect(() => {
    fetchQuestions(filtersRef.current);

    if (!isSupabaseConfigured) return;

    const channel = supabase
      .channel('public:questions')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'questions' },
        () => { fetchQuestions(filtersRef.current); }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [fetchQuestions]);

  // ── 6. Derived stats ───────────────────────────────────────
  const stats = useMemo(() => {
    // Danh sách bộ đề: { code, title, count }
    const examMap = new Map();
    for (const q of questions) {
      if (!q.exam_code) continue;
      const cur = examMap.get(q.exam_code)
        || { code: q.exam_code, title: q.exam_title || q.exam_code, count: 0 };
      cur.count += 1;
      examMap.set(q.exam_code, cur);
    }

    return {
      total:      questions.length,
      easy:       questions.filter(q => q.difficulty === 'easy').length,
      medium:     questions.filter(q => q.difficulty === 'medium').length,
      hard:       questions.filter(q => q.difficulty === 'hard').length,
      withImages: questions.filter(q => q.image_urls?.length > 0).length,
      noAnswer:   questions.filter(q => !q.answer).length,
      subjects:   [...new Set(questions.map(q => q.subject).filter(Boolean))],
      chapters:   [...new Set(questions.map(q => q.chapter).filter(Boolean))],
      exams:      [...examMap.values()].sort((a, b) => a.code.localeCompare(b.code)),
    };
  }, [questions]);

  return {
    questions,
    loading,
    error,
    stats,
    fetchQuestions,
    createQuestion,
    createQuestions,
    updateQuestion,
    deleteQuestion,
  };
}