import type { ReactNode } from "react";
import { PendingIconButton } from "@/components/pending-icon-button";
import { CompressedImageForm } from "@/components/compressed-image-form";

type ServerAction = (formData: FormData) => void | Promise<void>;
type EditOption = {
  action: ServerAction;
  value: string;
  label?: string;
  fieldName?: string;
  maxLength?: number;
  rows?: number;
  select?: { label: string; value: string; fieldName?: string; options: { value: string; label: string }[] };
};
type PhotoOption = { action: ServerAction; label?: string };
type Props = {
  fields: Record<string, string>;
  edit?: EditOption;
  replacePhoto?: PhotoOption;
  removePhoto?: PhotoOption;
  deleteAction?: ServerAction;
  deleteLabel?: string;
  children?: ReactNode;
  iconOnly?: boolean;
};

function HiddenFields({ fields }: { fields: Record<string, string> }) {
  return <>{Object.entries(fields).map(([name, value]) => (
    <input key={name} type="hidden" name={name} value={value} />
  ))}</>;
}

export function ContentMoreMenu({
  fields,
  edit,
  replacePhoto,
  removePhoto,
  deleteAction,
  deleteLabel = "Delete",
  children,
  iconOnly = false,
}: Props) {
  if (!edit && !replacePhoto && !removePhoto && !deleteAction && !children) return null;

  return (
    <details className="content-more-menu">
      <summary aria-label="Post actions" title="Post actions"><span className="content-more-label">Post actions</span><span className="content-more-icon" aria-hidden="true">⋯</span></summary>
      <div className="content-more-panel">
        {edit && (
          <details className="content-more-submenu">
            <summary>{edit.label ?? "Edit"}</summary>
            <form action={edit.action} className="content-menu-form">
              <HiddenFields fields={fields} />
              <label>
                <span className="sr-only">{edit.label ?? "Edit content"}</span>
                <textarea name={edit.fieldName ?? "body"} defaultValue={edit.value} maxLength={edit.maxLength ?? 3000} rows={edit.rows ?? 4} />
              </label>
              {edit.select && (
                <label>
                  <span>{edit.select.label}</span>
                  <select name={edit.select.fieldName ?? "visibility"} defaultValue={edit.select.value}>
                    {edit.select.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>
              )}
              <PendingIconButton className="btn btn-primary" label="Save content changes" pendingLabel="Saving…">Save changes</PendingIconButton>
            </form>
          </details>
        )}
        {replacePhoto && (
          <CompressedImageForm action={replacePhoto.action} className="content-menu-form">
            <HiddenFields fields={fields} />
            <label className="content-menu-file">{replacePhoto.label ?? "Replace photo"}<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required /></label>
            <button className="text-action" type="submit">Upload replacement</button>
          </CompressedImageForm>
        )}
        {removePhoto && (
          <details className="content-more-submenu">
            <summary>{removePhoto.label ?? "Remove photo"}</summary>
            <form action={removePhoto.action} className="content-menu-form">
              <HiddenFields fields={fields} />
              <p>This removes the image while keeping the rest of the content unchanged.</p>
              <PendingIconButton className="text-action danger-action" label="Confirm photo removal" pendingLabel="Removing…">Confirm removal</PendingIconButton>
            </form>
          </details>
        )}
        {deleteAction && (
          <details className="content-more-submenu">
            <summary>{deleteLabel}</summary>
            <form action={deleteAction} className="content-menu-form">
              <HiddenFields fields={fields} />
              <p>This permanently deletes this item from TIZIBANE.</p>
              <PendingIconButton className="text-action danger-action" label="Confirm delete content" pendingLabel="Deleting…">Confirm delete</PendingIconButton>
            </form>
          </details>
        )}
        {children}
      </div>
    </details>
  );
}
