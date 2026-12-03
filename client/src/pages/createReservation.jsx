import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getLocalDateValue } from "@/utils/date";
import { useNavigate, useSearchParams } from "react-router";
import ReservationForm from "@/components/ui/reservationForm";
import useUserStore from "@/store/user";
import { useEffect } from "react";

const RESERVATION_CUTOFF_MS = 2 * 60 * 60 * 1000;

function getReservationPrefill(searchParams, todayRange) {
  const startParam = searchParams.get("start");
  const parsedStart = startParam ? new Date(startParam) : null;
  const requestedStart = parsedStart && Number.isFinite(parsedStart.getTime())
    ? parsedStart
    : null;
  
  const requestedPartySize = Number(searchParams.get("partySize"));
  const partySize = Number.isInteger(requestedPartySize) && requestedPartySize >= 1
    ? requestedPartySize
    : 1;
  const requestedTimeSlotIdValue = Number(searchParams.get("timeSlotId"));
  const requestedTimeSlotId = Number.isInteger(requestedTimeSlotIdValue) && requestedTimeSlotIdValue >= 1
    ? requestedTimeSlotIdValue
    : null;
  const localDate = requestedStart ? getLocalDateValue(requestedStart) : getLocalDateValue();

  return {
    requestedTimeSlotId,
    formValues: {
      date: localDate,
      timeSlotId: "",
      partySize,
      dietaryRequirements: [],
    },
  };
}

// a hiker must book at least 2 hours before the slot.
// The slots are saved with the hut's wall clock written as if it were UTC (see formatDateTime and dateAndTimeStringsToDate),
// so the current time must be written in the same way before comparing it with the start of a slot
function isBookable(slot) {
  const now = new Date();
  const nowAsWallClock = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds());
  return new Date(slot.startDateTime).getTime() - nowAsWallClock >= RESERVATION_CUTOFF_MS;
}

function PageCreateReservation() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const user = useUserStore((state) => state.user);

  useEffect(() => {
    if (!user || user.role !== "HIKER") {
		navigate("/");
	}
  }, []);

  return (
    <section className="mx-auto max-w-3xl py-8">
      
      <Card className="border-white/70 bg-card/95 shadow-xl shadow-black/5 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Reservation details</CardTitle>
          <CardDescription>
            Pick a time range to see open slots. Reservations must be made at least 2 hours ahead.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ReservationForm
            prefill={getReservationPrefill(searchParams)}
            isBookable={isBookable}
            notBookableMessage="Reservations must be made at least 2 hours before the slot"
            getBodyFields={() => ({ userId: user.userId })}
            onSuccess={() => {
              toast.success("Reservation confirmed!");
              navigate("/", { viewTransition: true });
            }}
          />
        </CardContent>
      </Card>
    </section>
  );
}

export default PageCreateReservation;
