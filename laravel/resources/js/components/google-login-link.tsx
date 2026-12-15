import { usePage } from '@inertiajs/react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { redirect } from '@/routes/auth/google';

export default function GoogleLoginLink({ enabled }: { enabled: boolean }) {
    const { errors } = usePage().props;

    if (!enabled && !errors.google) {
        return null;
    }

    return (
        <div className="grid gap-2">
            {enabled && (
                <Button asChild variant="outline" className="w-full">
                    <a href={redirect.url()}>Continue with Google</a>
                </Button>
            )}
            <InputError message={errors.google} />
        </div>
    );
}
