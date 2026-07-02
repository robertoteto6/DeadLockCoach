import { beforeEach, describe, expect, it, vi } from "vitest";

const downloadBlobMock = vi.hoisted(() => vi.fn());

vi.mock("../shared", async (importActual) => ({
  ...(await importActual()),
  downloadBlob: downloadBlobMock,
  downloadJSON: vi.fn(),
}));

import { exportPlayerStats } from "../exportData";

describe("exportData", () => {
  beforeEach(() => {
    downloadBlobMock.mockClear();
  });

  it("exports player stats from current API field names", () => {
    exportPlayerStats(
      [
        {
          hero_id: 7,
          matches_played: 10,
          wins: 6,
          kills: 40,
          deaths: 20,
          assists: 30,
        },
      ],
      "Jugador Uno"
    );

    expect(downloadBlobMock).toHaveBeenCalledTimes(1);
    const [csv, filename] = downloadBlobMock.mock.calls[0];
    expect(filename).toBe("deadlock_player_jugador_uno.csv");
    expect(csv).toContain('"10"');
    expect(csv).toContain('"60.00"');
    expect(csv).toContain('"4.00"');
    expect(csv).toContain('"2.00"');
    expect(csv).toContain('"3.00"');
    expect(csv).toContain('"3.50"');
  });
});
