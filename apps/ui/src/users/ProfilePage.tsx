import type { AppUser } from "../user/user";
import { AccountPage } from "./AccountPage";

export function ProfilePage({ user }: { user: AppUser }) {
  return <AccountPage viewer={user} userId={user.id} title="Profile" />;
}
