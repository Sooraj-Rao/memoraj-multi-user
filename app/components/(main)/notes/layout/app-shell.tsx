"use client";

import { ReactNode, useState } from "react";
import { useAppData } from "@/app/context/app-data-context";
import AskMyNotesPanel from "../ai/ask-notes";
import AddDataInfo from "../main/add-modal";

const AppShell = ({ children }: { children: ReactNode }) => {
  const {
    showAddModal,
    updateData,
    setShowAddModal,
    setUpdateData,
    categories,
    alltags,
    refetch,
    question,
  } = useAppData();
  return (
    <>
      {!showAddModal && <AskMyNotesPanel />}

      {showAddModal && (
        <AddDataInfo
          fetchDatas={refetch}
          setshowAddModal={setShowAddModal}
          updateData={updateData}
          setupdateData={setUpdateData}
          alltags={alltags}
          categories={categories}
          defaultCategory={updateData.category || "Notes"}
        />
      )}

      <div
        className={`transition-[filter] duration-300 ease-in-out ${
          showAddModal || question ? "  hidden " : ""
        }`}
      >
        {children}
      </div>
    </>
  );
};

export default AppShell;
