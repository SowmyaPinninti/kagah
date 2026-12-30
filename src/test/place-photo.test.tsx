import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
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

it("waits to fetch offscreen photos and exposes an honest fallback once visible", async () => {
  mockLoad.mockReset().mockResolvedValue(null);
  let notify: IntersectionObserverCallback | undefined;
  class FakeObserver {
    constructor(cb: IntersectionObserverCallback) { notify = cb; }
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  try {
    render(<PlacePhoto id="offscreen" name="Offscreen venue" lat={53.4} lng={-2.2} mapsUrl="https://maps.google.com"/>);
    expect(screen.getByText("Photo loads when visible")).toBeInTheDocument();
    expect(mockLoad).not.toHaveBeenCalled();
    act(() => notify?.([{isIntersecting:true} as IntersectionObserverEntry], {} as IntersectionObserver));
    await screen.findByText("Verified photo unavailable");
    expect(mockLoad).toHaveBeenCalledTimes(1);
  } finally { vi.unstubAllGlobals(); }
});
it("times out a stalled photo request, ignores late responses, and allows retry", async () => {
  vi.useFakeTimers();
  let resolveLate: (value: unknown)=>void = ()=>{};
  mockLoad.mockReset().mockImplementationOnce(()=>new Promise(resolve=>{resolveLate=resolve})).mockResolvedValue(null);
  try {
    render(<PlacePhoto id="slow" name="Slow venue" lat={53.4} lng={-2.2} mapsUrl="https://maps.google.com"/>);
    expect(screen.getByText("Looking for a verified photo…")).toBeInTheDocument();
    act(()=>vi.advanceTimersByTime(35000));
    expect(screen.getByText("Verified photo unavailable")).toBeInTheDocument();
    await act(async()=>{resolveLate({url:"https://thumb.wikimedia.org/late.jpg"});});
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    await act(async()=>{fireEvent.click(screen.getByRole("button",{name:"Retry photo"}));});
    expect(mockLoad).toHaveBeenCalledTimes(2);
    expect(screen.getByText("Verified photo unavailable")).toBeInTheDocument();
  } finally {vi.useRealTimers();}
});

it("tries the same licensed property file via Commons before automatic search retry",async()=>{
  mockLoad.mockReset().mockResolvedValue(null);
  render(<PlacePhoto id="stay-ref-stockport-ihg" name="Holiday Inn Express Stockport" lat={53.4064262} lng={-2.1620702} mapsUrl="https://maps.google.com"/>);
  const img=screen.getByRole("img");
  expect(img.getAttribute("src")).toBe("/accommodation/stay-ref-stockport-ihg.jpg");
  fireEvent.error(img);
  expect(screen.getByRole("img").getAttribute("src")).toContain("thumb.wikimedia.org");
  expect(mockLoad).not.toHaveBeenCalled();
  fireEvent.error(screen.getByRole("img"));
  await screen.findByText("Verified photo unavailable");
  expect(mockLoad).toHaveBeenCalledTimes(1);
});
