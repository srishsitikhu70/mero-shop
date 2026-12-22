import { Role } from '../generated/prisma/enums.js';

export const PERMISSIONS = [
  'dashboard:read',
  'products:read',
  'products:write',
  'categories:write',
  'orders:read',
  'orders:write',
  'users:read',
  'users:write',
  'customers:read',
  'roles:read',
  'roles:write',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export interface PermissionDefinition {
  key: Permission;
  label: string;
  group: string;
  description: string;
}

export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  {
    key: 'dashboard:read',
    label: 'View Dashboard',
    group: 'Dashboard',
    description: 'View store KPIs, revenue metrics, and low-stock alerts.',
  },
  {
    key: 'products:read',
    label: 'View Products',
    group: 'Catalog',
    description: 'View product inventory and variant stock in management views.',
  },
  {
    key: 'products:write',
    label: 'Manage Products',
    group: 'Catalog',
    description: 'Create, edit, and delete products and product variants.',
  },
  {
    key: 'categories:write',
    label: 'Manage Categories',
    group: 'Catalog',
    description: 'Create, edit, and delete product categories.',
  },
  {
    key: 'orders:read',
    label: 'View Orders',
    group: 'Orders',
    description: 'View all customer orders and fulfillment details.',
  },
  {
    key: 'orders:write',
    label: 'Manage Orders',
    group: 'Orders',
    description: 'Update order status, payment status, and delete orders.',
  },
  {
    key: 'users:read',
    label: 'View All Users',
    group: 'Users & Access',
    description: 'View all user accounts across roles.',
  },
  {
    key: 'users:write',
    label: 'Manage Users',
    group: 'Users & Access',
    description: 'Create staff/admin accounts, edit users, and toggle account status.',
  },
  {
    key: 'customers:read',
    label: 'View Customers',
    group: 'Users & Access',
    description: 'Look up customer accounts for order support.',
  },
  {
    key: 'roles:read',
    label: 'View Roles & Permissions',
    group: 'Users & Access',
    description: 'View role definitions and assigned permission matrices.',
  },
  {
    key: 'roles:write',
    label: 'Manage Role Permissions',
    group: 'Users & Access',
    description: 'Modify permissions assigned to roles.',
  },
];

export const ADMIN_LOCKED_PERMISSIONS: Permission[] = ['roles:read', 'roles:write'];

export const DEFAULT_ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  [Role.ADMIN]: [...PERMISSIONS],
  [Role.STAFF]: ['orders:read', 'orders:write', 'customers:read', 'products:read'],
  [Role.CUSTOMER]: [],
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  [Role.ADMIN]: 'Full administrative access to orders, catalog, users, and roles.',
  [Role.STAFF]: 'Operations access for order fulfillment and customer lookup.',
  [Role.CUSTOMER]: 'Standard storefront shopper with cart, checkout, and order history.',
};
