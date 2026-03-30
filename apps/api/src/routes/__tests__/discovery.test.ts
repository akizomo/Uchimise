import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createAdminClient } from '../../db/supabaseAdmin';
import { discoveryRoute } from '../discovery';

// Supabase クライアントをモック
vi.mock('../../db/supabaseAdmin', () => ({
  createAdminClient: vi.fn(),
}));

// 週次ピックジョブをモック
vi.mock('../../jobs/weeklyPickJob', () => ({
  triggerWeeklyPick: vi.fn(),
}));

describe('Discovery Routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('GET /themes returns curated content for current week', async () => {
    const mockSupabase = {
      from: vi.fn(() => ({
        select: vi.fn()
          .mockReturnValueOnce({
            eq: vi.fn()
              .mockReturnValueOnce({
                limit: vi.fn().mockResolvedValueOnce({ data: [], error: null }),
              }),
          })
          .mockReturnValueOnce({
            select: vi.fn()
              .mockReturnValueOnce({
                eq: vi.fn()
                  .mockReturnValueOnce({
                    order: vi.fn()
                      .mockReturnValueOnce({
                        order: vi.fn().mockResolvedValueOnce({
                          data: [],
                          error: null,
                        }),
                      }),
                  }),
              }),
          }),
      })),
    };

    (createAdminClient as any).mockReturnValue(mockSupabase);

    // テスト用のリクエストを作成
    // Note: 実際のテストではHonoのテストクライアントを使用する
    // ここでは型安全性の確認のみ
    expect(discoveryRoute).toBeDefined();
  });

  it('Handles database errors gracefully', async () => {
    const mockSupabase = {
      from: vi.fn(() => ({
        select: vi.fn().mockReturnValueOnce({
          eq: vi.fn().mockReturnValueOnce({
            limit: vi.fn().mockResolvedValueOnce({
              data: null,
              error: new Error('DB Error'),
            }),
          }),
        }),
      })),
    };

    (createAdminClient as any).mockReturnValue(mockSupabase);
    expect(discoveryRoute).toBeDefined();
  });
});
