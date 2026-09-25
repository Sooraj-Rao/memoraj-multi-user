import { connectDB } from "@/app/db/mongo";
import Todo from "@/app/db/schemas/todos/todo-schema";

const TODO_RETENTION_DAYS = 7;

export const CleanupCompletedTodos = async (): Promise<{
  success: boolean;
  message: string;
  deletedCount?: number;
}> => {
  try {
    await connectDB();

    const cutoffDate = new Date(
      Date.now() - TODO_RETENTION_DAYS * 24 * 60 * 60 * 1000,
    );

    const result = await Todo.deleteMany({
      completed: true,
      completedAt: {
        $ne: null,
        $lte: cutoffDate,
      },
      updatedAt: {
        $lte: cutoffDate,
      },
    });

    return {
      success: true,
      message:
        result.deletedCount > 0
          ? `Deleted ${result.deletedCount} completed Todo${result.deletedCount === 1 ? "" : "s"}.`
          : "No completed Todos needed cleanup.",
      deletedCount: result.deletedCount,
    };
  } catch (error) {
    console.error("Completed Todo cleanup error:", error);

    return {
      success: false,
      message: "Failed to clean up completed Todos.",
      deletedCount: 0,
    };
  }
};