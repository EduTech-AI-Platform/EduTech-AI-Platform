import { Switch } from "@/shared/components/ui/switch";
import { useEffect, useState } from "react";

export interface SkillFormData {
    code: string;
    name: string;
    categoryId: number;
    isActive: boolean;
}

interface SkillCategoryOption {
    id?: number | string;
    name?: string;
}

interface SkillFormModalProps {
    open: boolean;
    onClose: (open: boolean) => void;
    onSubmit: (data: SkillFormData) => void;
    isSubmitting?: boolean;
    defaultCategoryId?: number | string;
    lockCategory?: boolean;
    categories?: SkillCategoryOption[];
    initial?: {
        id?: number | string;
        code?: string;
        name?: string;
        categoryId?: number | string;
        isActive?: boolean;
    } | null;
}

export function SkillFormModal({
    open,
    onClose,
    onSubmit,
    isSubmitting = false,
    defaultCategoryId = "",
    lockCategory = false,
    categories = [],
    initial = null,
}: SkillFormModalProps) {
    const resolvedCategoryId = String(
        lockCategory
            ? (defaultCategoryId ?? initial?.categoryId ?? "")
            : (initial?.categoryId ?? defaultCategoryId ?? "")
    );

    const [formData, setFormData] = useState({
        code: initial?.code || "",
        name: initial?.name || "",
        categoryId: resolvedCategoryId,
        isActive: initial?.isActive !== undefined ? Boolean(initial.isActive) : true,
    });

    const [errors, setErrors] = useState<{ code?: string; name?: string; categoryId?: string }>({});

    useEffect(() => {
        if (open) {
            setFormData({
                code: initial?.code || "",
                name: initial?.name || "",
                categoryId: resolvedCategoryId,
                isActive: initial?.isActive !== undefined ? Boolean(initial.isActive) : true,
            });
            setErrors({});
        }
    }, [open, initial, resolvedCategoryId]);

    if (!open) return null;

    const validate = () => {
        const newErrors: { code?: string; name?: string; categoryId?: string } = {};

        if (!formData.code.trim()) {
            newErrors.code = "Code of Skill can not be empty!";
        }

        if (!formData.name.trim()) {
            newErrors.name = "Name of Skill can not be empty!";
        }

        if (!formData.categoryId) {
            newErrors.categoryId = "Skill Category is required!";
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (!validate()) return;

        onSubmit({
            code: formData.code.trim(),
            name: formData.name.trim(),
            categoryId: Number(formData.categoryId),
            isActive: formData.isActive,
        });
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-lg border bg-background p-6 shadow-lg">
                <h3 className="mb-4 text-lg font-semibold">
                    {initial ? "Edit Skill" : "Create Skill"}
                </h3>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium mb-1">
                            Code <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={formData.code}
                            onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                            placeholder="VD: REACT"
                            className={`w-full rounded-md border p-2 text-sm focus:outline-none ${errors.code ? "border-red-500" : "border-input"
                                }`}
                        />
                        {errors.code && (
                            <p className="mt-1 text-xs text-red-500">{errors.code}</p>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-1">
                            Skill Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="VD: ReactJS / Next.js"
                            className={`w-full rounded-md border p-2 text-sm focus:outline-none ${errors.name ? "border-red-500" : "border-input"
                                }`}
                        />
                        {errors.name && (
                            <p className="mt-1 text-xs text-red-500">{errors.name}</p>
                        )}
                    </div>

                    {categories.length > 0 && (
                        <div>
                            <label className="block text-sm font-medium mb-1">
                                Skill Category <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={formData.categoryId}
                                disabled={lockCategory}
                                onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                                className={`w-full rounded-md border bg-background p-2 text-sm focus:outline-none disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed ${errors.categoryId ? "border-red-500" : "border-input"
                                    }`}
                            >
                                <option value="">Select category...</option>
                                {categories.map((cat) => (
                                    <option key={String(cat.id)} value={String(cat.id)}>
                                        {cat.name || `Category #${cat.id}`}
                                    </option>
                                ))}
                            </select>
                            {errors.categoryId && (
                                <p className="mt-1 text-xs text-red-500">{errors.categoryId}</p>
                            )}
                        </div>
                    )}

                    <div className="flex items-center justify-between pt-1">
                        <label htmlFor="active-status" className="text-sm font-medium cursor-pointer">
                            Active Status
                        </label>
                        <Switch
                            id="active-status"
                            checked={formData.isActive}
                            onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                        />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={() => onClose(false)}
                            className="rounded-md border px-4 py-2 text-sm hover:bg-accent"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                        >
                            {isSubmitting ? "Saving..." : "Save"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
