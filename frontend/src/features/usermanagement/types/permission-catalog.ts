export interface PermissionModuleOption {
  code: string;
  name: string;
  description?: string;
  displayOrder?: number;
  isActive?: boolean;
}

export interface PermissionCatalogDTO {
  modules: PermissionModuleOption[];
}
