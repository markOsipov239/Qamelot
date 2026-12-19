import type { AppUser } from "../user/user";
import { AccountPage } from "./AccountPage";

export function UserProfilePage({ user, userId }: { user: AppUser; userId: string }) {
  return <AccountPage viewer={user} userId={userId} />;
}
