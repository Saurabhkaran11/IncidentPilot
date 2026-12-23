import { Field } from '../../components/Field';
import { AWS_REGIONS } from '../../connect/regions';
import type { ConnectDraft, Environment, FieldErrors, StepId } from '../../connect/types';
import { slugify } from '../../connect/validate';
import { ApproverList, RadioGroup, SelectField } from './fields';

type Update = (patch: Partial<ConnectDraft>) => void;

/** Identifiers: no capitals, corrections or suggestions from a phone keyboard. */
const ID_INPUT = { autoCapitalize: 'off', autoCorrect: 'off', autoComplete: 'off', spellCheck: false } as const;

/** One line under the step heading saying what the step is for. */
export const STEP_INTRO: Record<StepId, string> = {
  workspace: 'Who this product belongs to.',
  account: 'The AWS account the function runs in.',
  application: 'The Lambda function and the alias a rollback moves.',
  evidence: 'Where the evidence comes from and which table holds the results.',
  approvers: 'Who may approve a plan.',
  review: 'Check every value, then review the generated files with your team.',
};

/** The form fields of steps 1 to 5. Values are shown as typed; checks use the trimmed values. */
export function StepFields({
  step,
  draft,
  errors,
  update,
}: {
  step: StepId;
  draft: ConnectDraft;
  errors: FieldErrors;
  update: Update;
}) {
  const text = (key: keyof ConnectDraft & string) => ({
    name: key,
    value: draft[key] as string,
    error: errors[key] ?? null,
    onChange: (event: { target: { value: string } }) => update({ [key]: event.target.value }),
  });

  switch (step) {
    case 'workspace': {
      const workspaceId = slugify(draft.workspace.trim());
      return (
        <>
          <Field label="Company name" autoComplete="organization" {...text('company')} />
          <Field
            label="Workspace name"
            hint={workspaceId ? `Workspace ID: ${workspaceId}` : 'Becomes the workspace ID, in lowercase with hyphens.'}
            autoComplete="off"
            {...text('workspace')}
          />
          <RadioGroup<Environment>
            legend="Environment"
            name="environment"
            value={draft.environment}
            onChange={(environment) => update({ environment })}
            options={[
              { value: 'production', label: 'Production', hint: 'Serves real traffic.' },
              { value: 'staging', label: 'Staging', hint: 'A copy for testing changes.' },
            ]}
          />
        </>
      );
    }
    case 'account':
      return (
        <>
          <Field
            label="AWS account ID"
            hint="12 digits, no spaces or hyphens."
            inputMode="numeric"
            maxLength={14}
            {...ID_INPUT}
            {...text('accountId')}
          />
          <SelectField
            label="Region"
            hint="Where the function runs. AWS commercial regions only."
            placeholder="Choose a region"
            options={AWS_REGIONS}
            name="region"
            value={draft.region}
            error={errors.region ?? null}
            onChange={(event) => update({ region: event.target.value })}
          />
        </>
      );
    case 'application': {
      const appId = slugify(draft.label.trim());
      const prefix = /^\d{12}$/.test(draft.accountId.trim()) ? `arn:aws:iam::${draft.accountId.trim()}:role/` : null;
      return (
        <>
          <Field
            label="Display name"
            hint={appId ? `Application ID: ${appId}` : 'How the product is named in IncidentPilot. Becomes the application ID.'}
            autoComplete="off"
            {...text('label')}
          />
          <Field
            label="Lambda function name"
            hint="The name, not the ARN. Up to 64 letters, numbers, hyphens or underscores."
            {...ID_INPUT}
            {...text('functionName')}
          />
          <Field
            label="Alias name"
            hint="The alias your traffic calls, such as live. Rollback moves this alias to the previous version."
            {...ID_INPUT}
            {...text('aliasName')}
          />
          <Field
            label="Execution role ARN"
            hint={prefix ? `Starts with ${prefix}` : "The function's execution role, in the account from the previous step."}
            placeholder={prefix ? `${prefix}role-name` : undefined}
            {...ID_INPUT}
            {...text('roleArn')}
          />
        </>
      );
    }
    case 'evidence':
      return (
        <>
          <Field
            label="CloudWatch log group"
            hint="Where the function writes its logs. Lambda's default is /aws/lambda/ and the function name."
            {...ID_INPUT}
            {...text('logGroup')}
          />
          <Field
            label="DynamoDB results table"
            hint="The table the function writes its results to. Checks after a rollback read it."
            {...ID_INPUT}
            {...text('resultsTable')}
          />
          <Field
            label="Table the function must never write to"
            hint="A table this function must not write to. It must be a different table from the results table."
            {...ID_INPUT}
            {...text('forbiddenTable')}
          />
        </>
      );
    case 'approvers':
      return <ApproverList values={draft.approvers} error={errors.approvers ?? null} onChange={(approvers) => update({ approvers })} />;
    case 'review':
      return null;
  }
}
