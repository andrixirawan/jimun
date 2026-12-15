import { Form, Head } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { approve, switchMethod } from '@/routes/auth/mobile';

type Props = {
    email: string;
    canAuthorize: boolean;
    callbackUrl: string | null;
};

export default function MobileAuthorize({
    email,
    canAuthorize,
    callbackUrl,
}: Props) {
    return (
        <>
            <Head title="Connect JIMUN Expo" />
            {callbackUrl ? (
                <Button asChild className="w-full">
                    <a href={callbackUrl} rel="noreferrer">
                        Open JIMUN Expo
                    </a>
                </Button>
            ) : canAuthorize ? (
                <>
                    <p className="text-sm text-muted-foreground">
                        Continue in the app as {email}.
                    </p>
                    <Form {...approve.form()}>
                        {({ processing }) => (
                            <Button
                                type="submit"
                                className="w-full"
                                disabled={processing}
                            >
                                Continue
                            </Button>
                        )}
                    </Form>
                    <Form {...switchMethod.form()}>
                        {({ processing }) => (
                            <Button
                                type="submit"
                                variant="outline"
                                className="w-full"
                                disabled={processing}
                            >
                                Use a different account
                            </Button>
                        )}
                    </Form>
                </>
            ) : (
                <p className="text-sm text-muted-foreground">
                    This request expired. Open JIMUN Expo to start again.
                </p>
            )}
        </>
    );
}

MobileAuthorize.layout = {
    title: 'Connect JIMUN Expo',
};
