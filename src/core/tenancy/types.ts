export type TenantType = "platform" | "direct" | "enterprise" | "white_label";

export type TenantScope = {
  tenantId: string;
  workspaceId: string;
};
