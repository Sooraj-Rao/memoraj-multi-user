"use server";
import Category from "@/app/db/schemas/notes/category-schema";
import { connectDB } from "@/app/db/mongo";
import { slugify } from "@/app/lib/(main)/notes/helpers/slug";
import Info from "@/app/db/schemas/notes/info-schema";
import { requireCurrentUserId } from "@/app/lib/shared/auth/current-user";

const DEFAULT_CATEGORY_NAME = "Notes";

export type CategoryItem = {
  name: string;
  slug: string;
};

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

type LeanCategory = { _id: unknown; name: string };

const findByNameCaseInsensitive = async (userId: string, name: string) =>
  Category.findOne({
    userId,
    name: new RegExp(`^${escapeRegex(name.trim())}$`, "i"),
  });

export const GetCategories = async (): Promise<{
  success: boolean;
  data: CategoryItem[];
}> => {
  try {
    const userId = await requireCurrentUserId();
    await connectDB();

    const categories = await Category.find({ userId })
      .sort({ createdAt: 1 })
      .lean();

    return {
      success: true,
      data: categories.map((c: LeanCategory) => ({
        name: c.name,
        slug: slugify(c.name),
      })),
    };
  } catch (error) {
    console.error("GetCategories failed:", error);
    return { success: false, data: [] };
  }
};

export const AddCategory = async (
  name: string,
): Promise<{ success: boolean; message: string }> => {
  const trimmed = name?.trim();

  if (!trimmed) {
    return { success: false, message: "Category name is required." };
  }

  const slug = slugify(trimmed);
  if (!slug) {
    return {
      success: false,
      message:
        "That name can't be turned into a valid URL — try letters or numbers.",
    };
  }

  try {
    const userId = await requireCurrentUserId();
    await connectDB();

    const existing = await findByNameCaseInsensitive(userId, trimmed);
    if (existing) {
      return {
        success: false,
        message: "A category with this name already exists.",
      };
    }

    const all = await Category.find({ userId }).lean();
    const slugClash = all.some((c: LeanCategory) => slugify(c.name) === slug);
    if (slugClash) {
      return {
        success: false,
        message: "That name is too similar to an existing category.",
      };
    }

    await Category.create({ userId, name: trimmed });

    return { success: true, message: "Category added." };
  } catch (error: unknown) {
    console.error("AddCategory failed:", error);
    const code = (error as { code?: number })?.code;
    if (code === 11000) {
      return {
        success: false,
        message: "A category with this name already exists.",
      };
    }
    return { success: false, message: "Failed to add category." };
  }
};

export const RenameCategory = async (
  currentName: string,
  newName: string,
): Promise<{ success: boolean; message: string }> => {
  const trimmedCurrent = currentName?.trim();
  const trimmedNew = newName?.trim();

  if (!trimmedCurrent || !trimmedNew) {
    return { success: false, message: "Category name is required." };
  }

  if (trimmedCurrent.toLowerCase() === trimmedNew.toLowerCase()) {
    return { success: false, message: "That's already the current name." };
  }

  const slug = slugify(trimmedNew);
  if (!slug) {
    return {
      success: false,
      message:
        "That name can't be turned into a valid URL — try letters or numbers.",
    };
  }

  try {
    const userId = await requireCurrentUserId();
    await connectDB();

    const category = await findByNameCaseInsensitive(userId, trimmedCurrent);
    if (!category) {
      return { success: false, message: "Category not found." };
    }

    const clash = await findByNameCaseInsensitive(userId, trimmedNew);
    if (clash) {
      return {
        success: false,
        message: "A category with this name already exists.",
      };
    }

    const all = await Category.find({ userId }).lean();
    const slugClash = all.some(
      (c: LeanCategory) =>
        String(c._id) !== String(category._id) && slugify(c.name) === slug,
    );
    if (slugClash) {
      return {
        success: false,
        message: "That name is too similar to an existing category.",
      };
    }

    const oldName = category.name as string;

    await Category.findOneAndUpdate(
      { _id: category._id, userId },
      { name: trimmedNew },
    );

    const matchFilter =
      oldName === DEFAULT_CATEGORY_NAME
        ? {
            userId,
            $or: [
              { category: oldName },
              { category: { $exists: false } },
              { category: null },
            ],
          }
        : { userId, category: oldName };

    await Info.updateMany(matchFilter, { category: trimmedNew });

    return { success: true, message: "Category renamed." };
  } catch (error) {
    console.error("RenameCategory failed:", error);
    return { success: false, message: "Failed to rename category." };
  }
};

export const DeleteEmptyCategory = async (
  name: string,
): Promise<{ success: boolean; message: string }> => {
  const trimmed = name?.trim();

  if (!trimmed) {
    return { success: false, message: "Category name is required." };
  }

  try {
    const userId = await requireCurrentUserId();
    await connectDB();

    const all = await Info.find({ userId, category: trimmed }).lean();
    if (all.length === 0) {
      await Category.findOneAndDelete({ userId, name: trimmed });
    }

    return {
      success: true,
      message: `Category ${trimmed.slice(0, 10)}... deleted `,
    };
  } catch (error: unknown) {
    console.error("Delete category failed:", error);

    return { success: false, message: "Failed to delete category." };
  }
};
