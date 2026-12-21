import { MainLayout } from "@/shared/components/layout/MainLayout";
import { ClassActivityManagementList } from "../../components/ClassActivityManagementList";
export function ClassActivityListPage() {
  return <MainLayout pathName={{ "class-activities": "Class Activities" }}><ClassActivityManagementList /></MainLayout>;
}
