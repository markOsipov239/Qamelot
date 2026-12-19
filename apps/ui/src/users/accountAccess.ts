import { canOpenAdmin, type Access } from "@qamelot/contracts";

export function canReadUserRoles(viewerId: string, viewerAccess: Access, userId: string): boolean {
  return viewerId === userId || canOpenAdmin(viewerAccess);
}

export function canEditUserAccount(
  viewerId: string,
  viewerAccess: Access,
  userId: string,
  rolesVisible: boolean,
): boolean {
  if (viewerId === userId || viewerAccess.globalAdmin) {
    return true;
  }
  return rolesVisible && canOpenAdmin(viewerAccess);
}
