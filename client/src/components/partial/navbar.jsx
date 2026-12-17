import logoOnLight from '@/assets/img/LogoName_removed.png';
import logoOnDark from '@/assets/img/LogoName_removed_white.png';
import { Link, useLocation, useNavigate, NavLink } from "react-router";
import { useState } from "react";
import api from '@/api'
import {
    NavigationMenu,
    NavigationMenuItem,
    NavigationMenuLink,
    NavigationMenuList,
} from "@/components/ui/navigation-menu"
import { Button } from "@/components/ui/button";
import useUserStore from '@/store/user';
import { Dialog } from 'radix-ui';
import { cn } from '@/lib/utils';
import { CircleUserRound, KeyRound, LogIn, LogOut, Menu, X } from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const ROLE_LABELS = { HIKER: "Hiker", EMPLOYEE: "Employee", WARDEN: "Warden" };

const linkClass = ({ isActive }) => cn(
    "rounded-md px-3 py-2 text-sm font-medium transition-colors",
    isActive
        ? "bg-primary/10 text-primary"
        : "text-muted-foreground hover:bg-muted hover:text-foreground"
);

function Navbar() {
    const location = useLocation();
    const navigate = useNavigate();
    const user = useUserStore((state) => state.user)
    const setUser = useUserStore((state) => state.setUser)
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const isStaff = user?.role === 'EMPLOYEE' || user?.role === 'WARDEN';

    const links = [
        { to: "/", label: "Home", end: true },
        ...(!isStaff ? [{ to: "/availability", label: "Availability" }] : []),
        ...(user && !isStaff ? [{ to: "/reservations/new", label: "Book a table" }] : []),
        ...(user && !isStaff ? [{ to: "/reservations", label: "My Reservations" }] : []),
        ...(user && !isStaff ? [{ to: "/hikes", label: "My Hikes"}] : []),
        ...(isStaff ? [{ to: "/capacity", label: "Define capacity" }] : []),
        ...(isStaff ? [{ to: "/reservations/book-for-hiker", label: "Book for a hiker"}] : []),
        ...(isStaff ? [{ to: "/hikers/new", label: "New hiker"}] : []),
        ...(isStaff ? [{ to: "/weekly-schedule", label: "Weekly schedule"}] : []),
        ...(isStaff ? [{ to: "/hikes/active", label: "Active hikes" }] : []),
    ];

    async function handleLogout() {
        await api.auth.logout();
        setUser(null)
        setMobileMenuOpen(false);
        navigate('/');
    }

	async function handleChangePassword() {
		setMobileMenuOpen(false);
		navigate("/auth/change-password");
	}

	// const HIDE_USER_MENU_PATHS = ['/login', '/signup'];
	const HIDE_USER_MENU_PATHS = ['/login'];
	const showGuestMenu = !user && !HIDE_USER_MENU_PATHS.some((p) => location.pathname.includes(p));

    return (
        <Dialog.Root open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <nav className="sticky top-0 z-20 w-full border-b bg-background/90 backdrop-blur">
                <div className="mx-auto flex h-16 max-w-screen-2xl items-center justify-between gap-3 px-4 sm:gap-4 lg:grid lg:grid-cols-[1fr_auto_1fr]">
                    <Link to="/" className="flex min-w-0 items-center justify-self-start" viewTransition>
                        <img 
                            src={logoOnLight} 
                            className="h-11 w-auto max-w-[52vw] dark:hidden sm:h-12 md:max-w-full" 
                            alt="Mountain Hut" />
                        <img 
                            src={logoOnDark} 
                            className="hidden h-11 w-auto max-w-[52vw] dark:block sm:h-12 md:max-w-full" 
                            alt="Mountain Hut" />
                    </Link>

                    <NavigationMenu className="hidden flex-none lg:flex">
                        <NavigationMenuList className="gap-1 xl:gap-8">
                            {links.map((link) => (
                                <NavigationMenuItem key={link.to}>
                                    <NavigationMenuLink asChild>
                                        <NavLink to={link.to} end={link.end} className={linkClass} viewTransition>
                                            {link.label}
                                        </NavLink>
                                    </NavigationMenuLink>
                                </NavigationMenuItem>
                            ))}
                        </NavigationMenuList>
                    </NavigationMenu>
                   {/*  */}
					<div className="hidden items-center justify-self-end gap-3 lg:flex">
						{user && (
							<div className="hidden text-right leading-tight xl:block">
								<p className="text-sm font-medium">{user.fullName}</p>
								<p className="text-xs text-muted-foreground">{ROLE_LABELS[user.role] ?? user.role}</p>
							</div>
						)}

						{(user || showGuestMenu) && (
							<DropdownMenu>
								<DropdownMenuTrigger asChild>
									<Button
										variant="ghost"
										size="icon-lg"
										aria-label={user ? "Open user menu" : "Open login menu"}
									>
										<CircleUserRound className="!h-6 !w-6" aria-hidden="true" />
									</Button>
								</DropdownMenuTrigger>
								<DropdownMenuContent align="end" className="w-56">
									{user ? (
										<>
											{/* <DropdownMenuLabel>
												<p className="text-sm font-medium">{user.fullName}</p>
												<p className="text-xs font-normal text-muted-foreground">
													{ROLE_LABELS[user.role] ?? user.role}
												</p>
											</DropdownMenuLabel>
											<DropdownMenuSeparator /> */}
											<DropdownMenuItem onSelect={handleChangePassword}>
												<KeyRound className="mr-2 h-4 w-4" />
												Change credentials
											</DropdownMenuItem>
											<DropdownMenuItem onSelect={handleLogout}>
												<LogOut className="mr-2 h-4 w-4" />
												Logout
											</DropdownMenuItem>
										</>
									) : (
										<DropdownMenuItem asChild>
											<Link
												to={`/auth/login?returnTo=${encodeURIComponent(location.pathname)}`}
												viewTransition
											>
												<LogIn className="mr-2 h-4 w-4" />
												Login
											</Link>
										</DropdownMenuItem>
									)}
								</DropdownMenuContent>
							</DropdownMenu>
						)}
					</div>

                    <Dialog.Trigger asChild>
                        <Button
                            className="justify-self-end lg:hidden"
                            size="icon-lg"
                            variant="ghost"
                            aria-label="Open navigation menu"
                        >
                            <Menu aria-hidden="true" />
                        </Button>
                    </Dialog.Trigger>
                </div>
            </nav>

            <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 duration-300 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in data-[state=closed]:fade-out motion-reduce:animate-none" />
                <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex h-dvh w-[min(88vw,24rem)] flex-col gap-6 border-l bg-background p-5 shadow-xl duration-300 ease-out data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:slide-in-from-right-full data-[state=closed]:slide-out-to-right-full motion-reduce:animate-none">
                    <div className="flex items-center justify-between gap-4">
                        <Dialog.Title className="text-lg font-semibold">Mountain Hut</Dialog.Title>
                        <Dialog.Close asChild>
                            <Button size="icon-lg" variant="ghost" aria-label="Close navigation menu">
                                <X aria-hidden="true" />
                            </Button>
                        </Dialog.Close>
                    </div>

                    {user && (
                        <div className="rounded-lg bg-muted/70 px-4 py-3">
                            <p className="font-medium">{user.fullName}</p>
                            <p className="text-sm text-muted-foreground">{ROLE_LABELS[user.role] ?? user.role}</p>
                        </div>
                    )}

                    <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
                        {links.map((link) => (
                            <NavLink
                                key={link.to}
                                to={link.to}
                                end={link.end}
                                viewTransition
                                onClick={() => setMobileMenuOpen(false)}
                                className={({ isActive }) => cn(
                                    "rounded-lg px-4 py-3 text-base font-medium transition-colors",
                                    isActive
                                        ? "bg-primary/10 text-primary"
                                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                                )}
                            >
                                {link.label}
                            </NavLink>
                        ))}
                    </nav>

                    <div className="mt-auto border-t pt-4">
					{user ? (
						<div className="flex flex-col gap-2">
							<Button
								className="w-full justify-start"
								variant="ghost"
								onClick={handleChangePassword}
							>
								<KeyRound className="mr-2 h-4 w-4" />
								Change credentials
							</Button>
							<Button
								className="w-full justify-start"
								variant="ghost"
								onClick={handleLogout}
							>
								<LogOut className="mr-2 h-4 w-4" />
								Logout
							</Button>
						</div>
					) : (
						location.pathname !== '/auth/login' && (
							<Button className="w-full justify-start" asChild>
								<Link
									to="/auth/login"
									viewTransition
									onClick={() => setMobileMenuOpen(false)}
								>
									<LogIn className="mr-2 h-4 w-4" />
									Login
								</Link>
							</Button>
						)
					)}
</div>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    )
}

export default Navbar;