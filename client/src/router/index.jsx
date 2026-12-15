import LayoutAuth from "@/layouts/auth";
import LayoutDefault from "@/layouts/default";
import LayoutError from "@/layouts/error";
import PageIndex from "@/pages";
import Page404 from "@/pages/404";
import PageLogin from "@/pages/login";
import PageCreateReservation from "@/pages/createReservation";
import PageMyReservations from "@/pages/reservations";
import PageCapacity from "@/pages/capacity";
import PageAvailability from "@/pages/availability";
import PageSignUp from "@/pages/signup";
import PageSetupPassword from "@/pages/setupPassword";
import useUserStore from "@/store/user";
import { createBrowserRouter } from "react-router";
import auth from "@/middlewares/auth";
import PageInspectReservation from "@/pages/inspectReservation";
import PageBookForHiker from "@/pages/bookForHiker";
import PageCreateHiker from "@/pages/createHiker";
import PageForgotPassword from "@/pages/forgotPassword";
import PageChangePassword from "@/pages/changePassword";
import PageWeeklySchedule from "@/pages/weekSchedule"
import PageHikes from "@/pages/hikes";
import PageActiveHikes from "@/pages/activeHikes";
import PageCreateHike from "@/pages/createHike";

const router = createBrowserRouter([
    {
        Component: LayoutDefault,
        loader: async() =>{
            await useUserStore.getState().getAuthenticatedUser();
            return null
        },
        HydrateFallback: () => (
            <div className="flex h-screen w-full items-center justify-center bg-background">
                <p className="text-muted-foreground font-medium animate-pulse">Loading app...</p>
            </div>
        ),
        children: [
            {
                index: true,
                Component: PageIndex,
                //middleware: [auth],
            },
            {
                path: 'availability',
                Component: PageAvailability,
            },
            {
                path: 'reservations',
                Component: PageMyReservations,
                middleware: [auth],
            },
            {
                path: 'reservations/new',
                Component: PageCreateReservation,
                middleware: [auth],
            },
            {
                path: 'reservations/:reservation_id',
                Component: PageInspectReservation,
                middleware: [auth],
            },
            {
                path: 'reservations/book-for-hiker',
                Component: PageBookForHiker,
                middleware: [auth],
            },
            {
                path: 'capacity',
                Component: PageCapacity,
                middleware: [auth],
            },
            {
                path: 'hikers/new',
                Component: PageCreateHiker,
                middleware: [auth],
            },
            {
                path: 'weekly-schedule',
                Component: PageWeeklySchedule,
                middleware: [auth],
            },
            {
                path: 'hikes',
                Component: PageHikes,
                middleware: [auth],
            },
            {
                path: 'hikes/active',
                Component: PageActiveHikes,
                middleware: [auth],
            },
            {
                path: 'hikes/new',
                Component: PageCreateHike,
                middleware: [auth],
            },
        ]
    },

    {
        Component: LayoutAuth,
        children: [
			{
                path: 'auth/change-password',
                Component: PageChangePassword,
				middleware: [auth]
            },
            {
                path: 'auth/login',
                Component: PageLogin
            },
            {
                path: 'auth/signup',
                Component: PageSignUp
            },
            {
                path: 'auth/setup-password',
                Component: () => <PageSetupPassword mode="setup"/>
            },
            {
                path: 'auth/reset-password',
                Component: () => <PageSetupPassword mode="reset"/>
            },
			{
                path: 'auth/forgot-password',
                Component: PageForgotPassword
            }
        ]
    },

    {
        Component: LayoutError,
        children: [
            {
                path: '*',
                Component: Page404
            }
        ]
    }
]);

export default router;
