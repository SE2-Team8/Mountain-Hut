import { Link } from "react-router";
import { ArrowRight, CalendarCheck, ClipboardList, LogIn, MapPin, Mountain, Phone, Route, Search, Users, Utensils, PhoneCall, UserRoundPlus, Calendar, Footprints } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import useUserStore from "@/store/user";
import logoMark from "@/assets/img/Logo_removed_background.png";

const FEATURES = [
    {
        icon: Utensils,
        title: "Meals at the hut",
        text: "Simple, healty food and drink, served at set times throughout the day.",
    },
    {
        icon: Users,
        title: "Shared tables",
        text: "Tables are shared, and your party is kept together whenever the seats allow it.",
    },
    {
        icon: CalendarCheck,
        title: "Plan with confidence",
        text: "Check the open time slots and book up to 2 hours before the meal.",
    },
];

const STAFF_ACTIONS = [
    {
        to: "/capacity",
        icon: ClipboardList,
        title: "Define time slots & tables",
        text: "Create a service slot and set its tables and seats, or copy the setup of a previous slot.",
    },
    {
        to: "/reservations/book-for-hiker",
        icon: PhoneCall,
        title: "Book for a hiker",
        text: "Enter a reservation received by phone, by message or at the hut, for a registered hiker or a temporary one."
    },
    {
        to: "/hikers/new",
        icon: UserRoundPlus,
        title: "Create a new hiker",
        text: "Create an account for a hiker. They will receive an email to set their password."
    },
    {
        to: "/weekly-schedule",
        icon: Calendar,
        title: "See weekly schedules",
        text: "Check the weekly schedules to organize the staff's work."
    },
    {
        to: "/hikes/active",
        icon: Footprints,
        title: "View active hikes",
        text: "See which hikers are out on a hike right now, and spot those who are late to return."
    }
];

const HUT_INFO = [
    {
        icon: Mountain,
        title: "About the hut",
        text: "Here you can rest and enjoy a heartwarming meal before packing up for your next adventure. You can find a car park in the back as well as e-bike charging stations.",
    },
    {
        icon: MapPin,
        secondaryIcon: Phone,
        title: "Location & Contact",
        text: (
            <>
                90, Sunny Street - Oakridge - Italy
                <br />
                +39 12345678
                <br />
                Call us all week from 9.00 AM to 5.00 PM
            </>
        ),
    },
    {
        icon: Route,
        title: "How to get here",
        text: "Take the highway towards Saltmere and take the first exit at 8.00 Km",
    },
    {
        icon: Search,
        title: "Points of interest",
        text: "From here you can reach Major Waterfall and the Old Mill.",
    },
];

const heroButton = "w-full sm:w-48";

function PageIndex() {
    const user = useUserStore((state) => state.user);
    const isStaff = user?.role === "EMPLOYEE" || user?.role === "WARDEN";
    const firstName = user?.fullName?.split(" ")[0];

    return (
        <div className="mx-auto max-w-5xl space-y-12 py-12">
            <section className="space-y-6 text-center">
                <img src={logoMark} alt="Mountain Hut" className="mx-auto h-30 w-auto" />
                <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
                    {user ? `Welcome back, ${firstName}` : "Your table at the mountain hut"}
                </h1>
                <p className="mx-auto max-w-2xl text-lg text-muted-foreground">
                    {isStaff
                        ? "Everything you need to run the hut's meal service, in one place."
                        : "Reserve a seat for your meal and keep the hut team up to date, whatever the mountain has in store for you."}
                </p>

                {!isStaff && (
                    <div className="mx-auto flex max-w-md flex-col items-stretch justify-center gap-3 sm:max-w-none sm:flex-row sm:items-center">
                        <Button size="lg" className={heroButton} asChild>
                            <Link to="/availability" viewTransition><Search />Check availability</Link>
                        </Button>
                        <Button size="lg" variant="secondary" className={heroButton} asChild>
                            <Link to="/reservations/new" viewTransition><CalendarCheck />Book a table</Link>
                        </Button>
                        {user && (
                            <Button size="lg" variant="secondary" className={heroButton} asChild>
                                <Link to="/hikes/new" viewTransition><Mountain />Register a hike</Link>
                            </Button>
                        )}
                        {!user && (
                            <Button size="lg" variant="outline" className={heroButton} asChild>
                                <Link to="/auth/login" viewTransition><LogIn />Login</Link>
                            </Button>
                        )}
                    </div>
                )}
            </section>

            {isStaff ? (
                <section className="flex flex-wrap justify-center gap-4">
                    {STAFF_ACTIONS.map(({ to, icon: Icon, title, text }) => (
                        <Card key={to} className="flex w-full max-w-sm flex-col">
                            <CardHeader className="flex-1">
                                <Icon className="mb-2 size-6 text-primary" aria-hidden="true" />
                                <CardTitle>{title}</CardTitle>
                                <CardDescription>{text}</CardDescription>
                            </CardHeader>
                            <div className="px-6 pb-6">
                                <Button className="w-full" asChild>
                                    <Link to={to} viewTransition>Open<ArrowRight /></Link>
                                </Button>
                            </div>
                        </Card>
                    ))}
                </section>
            ) : (
                <section className="grid gap-4 sm:grid-cols-3">
                    {FEATURES.map(({ icon: Icon, title, text }) => (
                        <Card key={title}>
                            <CardHeader>
                                <Icon className="mb-2 size-6 text-primary" aria-hidden="true" />
                                <CardTitle>{title}</CardTitle>
                                <CardDescription>{text}</CardDescription>
                            </CardHeader>
                        </Card>
                    ))}
                </section>
            )}

            {!isStaff && (
                <section className="space-y-5">
                    <div className="text-center">
                        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Discover the hut</h2>
                        <p className="mt-2 text-muted-foreground">Plan your visit and explore the surrounding area.</p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        {HUT_INFO.map(({ icon: Icon, secondaryIcon: SecondaryIcon, title, text }) => (
                            <Card key={title}>
                                <CardHeader>
                                    <div className="mb-2 flex items-center gap-2 text-primary">
                                        <Icon className="size-6" aria-hidden="true" />
                                        {SecondaryIcon && <SecondaryIcon className="size-6" aria-hidden="true" />}
                                    </div>
                                    <CardTitle>{title}</CardTitle>
                                    <CardDescription>{text}</CardDescription>
                                </CardHeader>
                            </Card>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}

export default PageIndex;
