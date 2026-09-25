"use client";

import {
  createContext,
  Dispatch,
  ReactNode,
  SetStateAction,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { Attachment } from "../actions/(main)/notes/attachments/attachments";
import { DataItem } from "../components/(main)/notes/main/data-card";
import { CategoryItem, GetCategories } from "../actions/(main)/notes/categories/category";
import { FetchDataInfo } from "../actions/(main)/notes/main/info";


export type UpdateDataShape = {
  name: string;
  _id: string;
  update: boolean;
  favorite: number | null;
  desc: string;
  tags: string[];
  category: string;
  attachments: Attachment[];
  reminderAt: string | null;
};

const emptyUpdateData: UpdateDataShape = {
  name: "",
  _id: "",
  update: false,
  favorite: null,
  desc: "",
  tags: [],
  category: "Notes",
  attachments: [],
  reminderAt: null,
};
type AppDataContextValue = {
  question: string;
  setQuestion: (v: string) => void;
  data: DataItem[];
  alltags: string[];
  categories: CategoryItem[];
  loading: boolean;
  refetch: () => Promise<void>;
  showAddModal: boolean;
  updateData: UpdateDataShape;
  openAddModal: (defaultCategory?: string) => void;
  openEditModal: (note: DataItem) => void;
  closeAddModal: () => void;
  setShowAddModal: Dispatch<SetStateAction<boolean>>;
  setUpdateData: Dispatch<SetStateAction<UpdateDataShape>>;
};

const AppDataContext = createContext<AppDataContextValue | null>(null);

export const AppDataProvider = ({ children }: { children: ReactNode }) => {
  const [data, setData] = useState<DataItem[]>([]);
  const [alltags, setAlltags] = useState<string[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [question, setQuestion] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [updateData, setUpdateData] =
    useState<UpdateDataShape>(emptyUpdateData);
  const refetch = useCallback(async () => {
    const [notesRes, categoriesRes] = await Promise.all([
      FetchDataInfo(),
      GetCategories(),
    ]);

    if (notesRes.success) {
      setData(notesRes.data);
      setAlltags(notesRes.tags);
    }
    if (categoriesRes.success) {
      setCategories(categoriesRes.data);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    refetch();
  }, [refetch]);

  const openAddModal = (defaultCategory?: string) => {
    setUpdateData({ ...emptyUpdateData, category: defaultCategory || "Notes" });
    setShowAddModal(true);
  };

  const openEditModal = (note: DataItem) => {
    setUpdateData({
      name: note.name,
      _id: note._id,
      update: true,
      favorite: note.favorite,
      desc: note.desc,
      tags: note.tags || [],
      category: note.category || "Notes",
      attachments: note.attachments || [],
      reminderAt: note.reminderAt || null,
    });
    setShowAddModal(true);
  };

  const closeAddModal = () => {
    setShowAddModal(false);
    setUpdateData(emptyUpdateData);
  };

  return (
    <AppDataContext.Provider
      value={{
        question,
        setQuestion,
        data,
        alltags,
        categories,
        loading,
        refetch,
        showAddModal,
        updateData,
        openAddModal,
        openEditModal,
        closeAddModal,
        setShowAddModal,
        setUpdateData,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
};

export const useAppData = () => {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error("useAppData must be used within AppDataProvider");
  }
  return ctx;
};
