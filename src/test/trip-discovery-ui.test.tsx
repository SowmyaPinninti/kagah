import {render,screen,fireEvent,waitFor} from "@testing-library/react";
import {describe,it,expect,vi,beforeEach} from "vitest";
import {TripDiscovery} from "@/components/kagah/TripDiscovery";
const mocks=vi.hoisted(()=>({locate:vi.fn(),nearbyTripPlaces:vi.fn(),loadPlacePhoto:vi.fn()}));
vi.mock("@/lib/api/travel.functions",()=>mocks);
beforeEach(()=>{
  vi.resetAllMocks();
  mocks.locate.mockResolvedValue({source:"live",data:{label:"York",lat:53.96,lng:-1.08}});
  mocks.nearbyTripPlaces.mockResolvedValue({liveAvailable:false,data:[]});
  mocks.loadPlacePhoto.mockResolvedValue(null);
});
describe("Trip discovery interface",()=>{
  it("disables the booking link for incomplete or reversed dates and invalid guest counts",async()=>{
    render(<TripDiscovery kind="stays" initialQuery="York"/>);
    await screen.findByText(/Live place search is temporarily unavailable/);
    const checkin=screen.getByLabelText("Check-in"),checkout=screen.getByLabelText("Check-out"),guests=screen.getByLabelText("Guests");
    fireEvent.change(checkin,{target:{value:"2027-02-03"}});
    expect(screen.getByRole("button",{name:"Compare accommodation prices"})).toBeDisabled();
    fireEvent.change(checkout,{target:{value:"2027-02-01"}});
    expect(screen.getByRole("alert")).toHaveTextContent("Check-out must be after check-in");
    fireEvent.change(checkout,{target:{value:"2027-02-05"}});
    fireEvent.change(guests,{target:{value:"0"}});
    expect(screen.getByRole("button",{name:"Compare accommodation prices"})).toBeDisabled();
    fireEvent.change(guests,{target:{value:"13"}});
    expect(screen.getByRole("button",{name:"Compare accommodation prices"})).toBeDisabled();
    fireEvent.change(guests,{target:{value:"2"}});
    const href=screen.getByRole("link",{name:"Compare accommodation prices"}).getAttribute("href");
    const url=new URL(href!);
    expect(url.searchParams.get("checkin")).toBe("2027-02-03");
    expect(url.searchParams.get("checkout")).toBe("2027-02-05");
    expect(url.searchParams.get("group_adults")).toBe("2");
  });
  it("renders a source-linked market, applies radius changes and handles an outage without fake places",async()=>{
    mocks.nearbyTripPlaces.mockResolvedValueOnce({liveAvailable:true,data:[{id:"osm-node-1",name:"Market fixture",kind:"marketplace",distance:1,lat:53.96,lng:-1.08,sourceUrl:"https://www.openstreetmap.org/node/1"}]});
    render(<TripDiscovery kind="shopping" initialQuery="York"/>);
    await screen.findByText("Market fixture");
    expect(screen.getByRole("link",{name:"OpenStreetMap source"})).toHaveAttribute("href","https://www.openstreetmap.org/node/1");
    fireEvent.change(screen.getByLabelText("Search radius"),{target:{value:"10"}});
    fireEvent.click(screen.getByRole("button",{name:"Search"}));
    await screen.findByText(/Live place search is temporarily unavailable/);
    expect(screen.queryByText("Market fixture")).not.toBeInTheDocument();
    await waitFor(()=>expect(mocks.nearbyTripPlaces).toHaveBeenLastCalledWith({data:{lat:53.96,lng:-1.08,kind:"shopping",radiusKm:10}}));
  });
});

it("shows explicit registered-stay source and duration-sensitive provider links without claiming inventory",async()=>{
  mocks.nearbyTripPlaces.mockResolvedValueOnce({provider:"fsa",liveAvailable:true,data:[{id:"fsa-stay-1",provider:"fsa",name:"Registered hotel fixture",kind:"Registered hotel / B&B / guest house",distance:1,lat:53.96,lng:-1.08,sourceUrl:"https://ratings.food.gov.uk/business/1",stayCategories:[],amenities:[]}]});
  render(<TripDiscovery kind="stays" initialQuery="York"/>);
  await screen.findByText("Registered hotel fixture");
  expect(screen.getByRole("link",{name:"Food Standards Agency register"})).toHaveAttribute("href","https://ratings.food.gov.uk/business/1");
  fireEvent.click(screen.getByRole("button",{name:"Weekly"}));
  expect(screen.getByText(/weekly price is not weekly availability/)).toBeInTheDocument();
  expect(screen.getByRole("link",{name:/SpareRoom/})).toHaveAttribute("href","https://www.spareroom.co.uk/search/");
  fireEvent.click(screen.getByRole("button",{name:"Dormitories"}));
  expect(screen.queryByText("Registered hotel fixture")).not.toBeInTheDocument();
  expect(screen.getByText(/No locally verified dormitories/)).toBeInTheDocument();
  expect(screen.getByRole("link",{name:/Hostelworld/})).toBeInTheDocument();
});
