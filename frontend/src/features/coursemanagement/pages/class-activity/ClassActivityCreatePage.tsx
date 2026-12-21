import { MainLayout } from "@/shared/components/layout/MainLayout";
import { ClassActivityForm } from "../../components/ClassActivityForm";

export function ClassActivityCreatePage() {
  return <MainLayout pathName={{ "class-activities": "Class Activities", create: "Add Comment" }}>
    <div className="mx-auto w-full max-w-2xl pb-8"><ClassActivityForm /></div>
  </MainLayout>;
}
