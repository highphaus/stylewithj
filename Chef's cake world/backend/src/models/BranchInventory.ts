import mongoose, { Document, Schema } from 'mongoose';

export interface IBranchInventoryDocument extends Document {
  branchId: mongoose.Types.ObjectId;
  branchCode: string;
  productKey: string;
  productId?: mongoose.Types.ObjectId | null;
  isAvailable: boolean;
  stockCount: number;
  dailyCapacity: number;
  branchPrice?: number | null;
  currentBookings: number;
  lastUpdated: Date;
}

const branchInventorySchema = new Schema<IBranchInventoryDocument>(
  {
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    branchCode: { type: String, required: true, uppercase: true, trim: true, index: true },
    productKey: { type: String, required: true, trim: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
    isAvailable: { type: Boolean, default: true },
    stockCount: { type: Number, default: 25, min: 0 },
    dailyCapacity: { type: Number, default: 50, min: 0 },
    branchPrice: { type: Number, default: null },
    currentBookings: { type: Number, default: 0 },
    lastUpdated: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

branchInventorySchema.index({ branchId: 1, productKey: 1 }, { unique: true });

export const BranchInventory = mongoose.model<IBranchInventoryDocument>('BranchInventory', branchInventorySchema);
