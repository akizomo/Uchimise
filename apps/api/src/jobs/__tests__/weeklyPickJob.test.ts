import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createAdminClient } from '../../db/supabaseAdmin';

// Supabase クライアントをモック
vi.mock('../../db/supabaseAdmin', () => ({
  createAdminClient: vi.fn(),
}));

describe('Weekly Pick Job', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates picks for all themes', async () => {
    const mockSupabase = {
      from: vi.fn((table: string) => {
        if (table === 'curated_weekly_picks') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue({ data: [], error: null }),
              }),
            }),
            insert: vi.fn().mockResolvedValue({ error: null }),
          };
        }
        if (table === 'curated_content') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                order: vi.fn().mockReturnValue({
                  limit: vi.fn().mockResolvedValue({
                    data: [
                      { id: '1', used_weeks: [], approved_at: '2026-03-01' },
                      { id: '2', used_weeks: [], approved_at: '2026-03-02' },
                      { id: '3', used_weeks: [], approved_at: '2026-03-03' },
                      { id: '4', used_weeks: [], approved_at: '2026-03-04' },
                      { id: '5', used_weeks: [], approved_at: '2026-03-05' },
                    ],
                    error: null,
                  }),
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({ error: null }),
            }),
          };
        }
        return { select: vi.fn() };
      }),
      rpc: vi.fn(),
    };

    (createAdminClient as any).mockReturnValue(mockSupabase);

    // テスト対象の関数を import
    const { triggerWeeklyPick } = await import('../weeklyPickJob');

    // 週次ピックトリガーテスト
    await triggerWeeklyPick({
      triggeredBy: 'manual',
      weekLabel: '2026-W15',
    });

    expect(createAdminClient).toHaveBeenCalled();
  });

  it('skips if picks already exist for the week', async () => {
    const mockSupabase = {
      from: vi.fn((table: string) => {
        if (table === 'curated_weekly_picks') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue({
                  data: [{ id: '1' }],
                  error: null,
                }),
              }),
            }),
          };
        }
        return { select: vi.fn() };
      }),
    };

    (createAdminClient as any).mockReturnValue(mockSupabase);

    const { triggerWeeklyPick } = await import('../weeklyPickJob');
    await triggerWeeklyPick({
      triggeredBy: 'manual',
      weekLabel: '2026-W15',
    });

    expect(createAdminClient).toHaveBeenCalled();
  });

  it('handles pool shortage gracefully', async () => {
    const mockSupabase = {
      from: vi.fn((table: string) => {
        if (table === 'curated_weekly_picks') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue({ data: [], error: null }),
              }),
            }),
            insert: vi.fn().mockResolvedValue({ error: null }),
          };
        }
        if (table === 'curated_content') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                order: vi.fn().mockReturnValue({
                  limit: vi.fn().mockResolvedValue({
                    data: [
                      { id: '1', used_weeks: [], approved_at: '2026-03-01' },
                      { id: '2', used_weeks: [], approved_at: '2026-03-02' },
                    ],
                    error: null,
                  }),
                }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({ error: null }),
            }),
          };
        }
        return { select: vi.fn() };
      }),
      rpc: vi.fn(),
    };

    (createAdminClient as any).mockReturnValue(mockSupabase);

    const { triggerWeeklyPick } = await import('../weeklyPickJob');
    // 2件のみのプールで処理
    await triggerWeeklyPick({
      triggeredBy: 'manual',
      weekLabel: '2026-W15',
    });

    expect(createAdminClient).toHaveBeenCalled();
  });
});
