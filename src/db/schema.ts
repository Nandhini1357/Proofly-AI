import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  displayName: text('display_name').notNull(),
  passwordHash: text('password_hash'),
  authProvider: text('auth_provider').notNull().default('google'),
  phone: text('phone'),
  location: text('location'),
  currency: text('currency').notNull().default('USD'),
  resetTokenHash: text('reset_token_hash'),
  resetTokenExpiresAt: timestamp('reset_token_expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  brand: text('brand').notNull(),
  modelNumber: text('model_number'),
  serialNumber: text('serial_number'),
  category: text('category').notNull().default('electronics'),
  purchaseDate: text('purchase_date'),
  purchasePrice: doublePrecision('purchase_price').notNull().default(0),
  invoiceNumber: text('invoice_number'),
  sellerName: text('seller_name'),
  warrantyDurationMonths: integer('warranty_duration_months'),
  warrantyExpiryDate: text('warranty_expiry_date'),
  condition: text('condition').notNull().default('excellent'),
  imageUrl: text('image_url'),
  notes: text('notes'),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const documents = pgTable('documents', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  docType: text('doc_type').notNull().default('invoice'),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSize: integer('file_size').notNull(),
  storageKey: text('storage_key').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const repairs = pgTable('repairs', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  issueTitle: text('issue_title').notNull(),
  description: text('description'),
  repairDate: text('repair_date').notNull(),
  cost: doublePrecision('cost').notNull().default(0),
  coveredByWarranty: boolean('covered_by_warranty').notNull().default(false),
  serviceProvider: text('service_provider'),
  status: text('status').notNull().default('completed'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const maintenanceSchedules = pgTable('maintenance_schedules', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  description: text('description'),
  scheduledDate: text('scheduled_date').notNull(),
  completedDate: text('completed_date'),
  cost: doublePrecision('cost').notNull().default(0),
  status: text('status').notNull().default('scheduled'),
  reminderDaysBefore: integer('reminder_days_before').notNull().default(7),
  serviceProvider: text('service_provider'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const activities = pgTable('activities', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id').references(() => products.id, {
    onDelete: 'set null',
  }),
  actionType: text('action_type').notNull(),
  title: text('title').notNull(),
  details: text('details'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  products: many(products),
  documents: many(documents),
  repairs: many(repairs),
  maintenanceSchedules: many(maintenanceSchedules),
  activities: many(activities),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  owner: one(users, {
    fields: [products.userId],
    references: [users.id],
  }),
  documents: many(documents),
  repairs: many(repairs),
  maintenanceSchedules: many(maintenanceSchedules),
  activities: many(activities),
}));

export const documentsRelations = relations(documents, ({ one }) => ({
  product: one(products, {
    fields: [documents.productId],
    references: [products.id],
  }),
  owner: one(users, {
    fields: [documents.userId],
    references: [users.id],
  }),
}));

export const repairsRelations = relations(repairs, ({ one }) => ({
  product: one(products, {
    fields: [repairs.productId],
    references: [products.id],
  }),
  owner: one(users, {
    fields: [repairs.userId],
    references: [users.id],
  }),
}));

export const maintenanceSchedulesRelations = relations(
  maintenanceSchedules,
  ({ one }) => ({
    product: one(products, {
      fields: [maintenanceSchedules.productId],
      references: [products.id],
    }),
    owner: one(users, {
      fields: [maintenanceSchedules.userId],
      references: [users.id],
    }),
  }),
);

export const activitiesRelations = relations(activities, ({ one }) => ({
  owner: one(users, {
    fields: [activities.userId],
    references: [users.id],
  }),
  product: one(products, {
    fields: [activities.productId],
    references: [products.id],
  }),
}));
