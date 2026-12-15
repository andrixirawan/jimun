import { Form, Head, Link, usePage } from '@inertiajs/react';
import { useRef } from 'react';
import PasswordSetupController from '@/actions/App/Http/Controllers/Settings/PasswordSetupController';
import SecurityController from '@/actions/App/Http/Controllers/Settings/SecurityController';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { link } from '@/routes/auth/google';
import { confirm, edit } from '@/routes/security';
import type { Props as ManagePasskeysProps } from '@/components/manage-passkeys';
import ManagePasskeys from '@/components/manage-passkeys';
import type { Props as ManageTwoFactorProps } from '@/components/manage-two-factor';
import ManageTwoFactor from '@/components/manage-two-factor';

// oxfmt-ignore
type Props = {
    canLoginWithGoogle: boolean;
    googleLinked: boolean;
    passwordConfirmed: boolean;
    canSetPassword: boolean;
    settingPassword: boolean;
    passwordRules: string;
} & ManagePasskeysProps &
    ManageTwoFactorProps;

export default function Security(props: Props) {
    const passwordInput = useRef<HTMLInputElement>(null);
    const currentPasswordInput = useRef<HTMLInputElement>(null);
    const { errors } = usePage().props;
    const passwordForm = props.settingPassword
        ? PasswordSetupController.update.form()
        : SecurityController.update.form();

    return (
        <>
            <Head title="Security settings" />

            <h1 className="sr-only">Security settings</h1>

            {(props.canLoginWithGoogle || props.googleLinked) && (
                <div className="space-y-3">
                    <Heading variant="small" title="Google sign-in" />
                    {props.googleLinked ? (
                        <p className="text-sm text-muted-foreground">
                            Google is connected.
                        </p>
                    ) : props.passwordConfirmed ? (
                        <Form {...link.form()}>
                            {({ processing }) => (
                                <Button
                                    type="submit"
                                    variant="outline"
                                    disabled={processing}
                                >
                                    Connect Google
                                </Button>
                            )}
                        </Form>
                    ) : (
                        <>
                            <p className="text-sm text-muted-foreground">
                                Confirm with your password or passkey to connect
                                Google.
                            </p>
                            <Button asChild variant="outline">
                                <Link href={confirm()}>Connect Google</Link>
                            </Button>
                        </>
                    )}
                    <InputError message={errors.google} />
                </div>
            )}

            <div className="space-y-6">
                <Heading variant="small" title="Email and password" />

                {props.canSetPassword && !props.settingPassword && (
                    <Form
                        {...PasswordSetupController.store.form()}
                        className="space-y-3"
                        options={{ preserveScroll: true }}
                    >
                        {({ processing }) => (
                            <>
                                <p className="text-sm text-muted-foreground">
                                    Use an email link to add or reset your
                                    password.
                                </p>
                                <Button
                                    type="submit"
                                    variant="outline"
                                    disabled={processing}
                                >
                                    Email a password link
                                </Button>
                            </>
                        )}
                    </Form>
                )}
                <InputError message={errors.password_setup} />

                <h3 className="text-sm font-medium">
                    {props.settingPassword ? 'Set password' : 'Change password'}
                </h3>
                <Form
                    key={
                        props.settingPassword
                            ? 'set-password'
                            : 'change-password'
                    }
                    {...passwordForm}
                    options={{
                        preserveScroll: true,
                    }}
                    resetOnError={[
                        'password',
                        'password_confirmation',
                        'current_password',
                    ]}
                    resetOnSuccess
                    onError={(errors) => {
                        if (errors.password) {
                            passwordInput.current?.focus();
                        }

                        if (errors.current_password) {
                            currentPasswordInput.current?.focus();
                        }
                    }}
                    className="space-y-6"
                >
                    {({ errors, processing }) => (
                        <>
                            {!props.settingPassword && (
                                <div className="grid gap-2">
                                    <Label htmlFor="current_password">
                                        Current password
                                    </Label>

                                    <PasswordInput
                                        id="current_password"
                                        ref={currentPasswordInput}
                                        name="current_password"
                                        className="mt-1 block w-full"
                                        autoComplete="current-password"
                                        placeholder="Current password"
                                    />

                                    <InputError
                                        message={errors.current_password}
                                    />
                                </div>
                            )}

                            <div className="grid gap-2">
                                <Label htmlFor="password">New password</Label>

                                <PasswordInput
                                    id="password"
                                    ref={passwordInput}
                                    name="password"
                                    className="mt-1 block w-full"
                                    autoComplete="new-password"
                                    placeholder="New password"
                                    passwordrules={props.passwordRules}
                                />

                                <InputError message={errors.password} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="password_confirmation">
                                    Confirm password
                                </Label>

                                <PasswordInput
                                    id="password_confirmation"
                                    name="password_confirmation"
                                    className="mt-1 block w-full"
                                    autoComplete="new-password"
                                    placeholder="Confirm password"
                                    passwordrules={props.passwordRules}
                                />

                                <InputError
                                    message={errors.password_confirmation}
                                />
                            </div>

                            <div className="flex items-center gap-4">
                                <Button
                                    disabled={processing}
                                    data-test="update-password-button"
                                >
                                    {props.settingPassword
                                        ? 'Set password'
                                        : 'Save password'}
                                </Button>
                                {props.settingPassword && (
                                    <Button asChild variant="ghost">
                                        <Link href={edit()}>Cancel</Link>
                                    </Button>
                                )}
                            </div>
                        </>
                    )}
                </Form>
            </div>

            {props.passwordConfirmed ? (
                <>
                    <ManageTwoFactor
                        canManageTwoFactor={props.canManageTwoFactor}
                        requiresConfirmation={props.requiresConfirmation}
                        twoFactorEnabled={props.twoFactorEnabled}
                    />

                    <ManagePasskeys
                        canManagePasskeys={props.canManagePasskeys}
                        passkeys={props.passkeys}
                    />
                </>
            ) : (
                (props.canManagePasskeys || props.canManageTwoFactor) && (
                    <div className="space-y-3">
                        <Heading
                            variant="small"
                            title="Passkeys and two-factor authentication"
                            description="Confirm with your password or passkey to manage these settings."
                        />
                        <Button asChild variant="outline">
                            <Link href={confirm()}>Confirm identity</Link>
                        </Button>
                    </div>
                )
            )}
        </>
    );
}

Security.layout = {
    breadcrumbs: [
        {
            title: 'Security settings',
            href: edit(),
        },
    ],
};
