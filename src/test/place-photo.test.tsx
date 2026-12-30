import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PlacePhoto } from "@/components/kagah/PlacePhoto";
const mockLoad = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/travel.functions", () => ({ loadPlacePhoto: mockLoad }));

describe("Place photo presentation", () => {
  it("labels archival building imagery and never substitutes the previous venue's image", async () => {
    mockLoad.mockReset().mockResolvedValueOnce({url:"https://thumb.wikimedia.org/venue.jpg", source:"https://commons.wikimedia.org/wiki/File:Venue.jpg",author:"Author",license:"CC BY 2.0",licenseUrl:"https://creativecommons.org/licenses/by/2.0",caption:"Archival exterior — not current interior"}).mockResolvedValue(null);
    const view = render(<PlacePhoto id="venue-a" name="Venue A" lat={53.4} lng={-2.2} mapsUrl="https://maps.google.com"/>);
    const img = await screen.findByRole("img", {name:"Archival exterior — not current interior"});
    expect(screen.getByText(/Archival exterior/)).toBeInTheDocument();
    fireEvent.error(img);
    await screen.findByText("Verified photo unavailable");
    expect(mockLoad.mock.calls[1]?.[0].data.excludeUrl).toBe("https://thumb.wikimedia.org/venue.jpg");
    expect(screen.getByRole("link",{name:/View place photos/})).toBeInTheDocument();
    view.rerender(<PlacePhoto id="venue-b" name="Venue B" lat={53.4} lng={-2.2} mapsUrl="https://maps.google.com"/>);
    await waitFor(()=>expect(mockLoad).toHaveBeenCalledTimes(3));
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
