import os
import zipfile

def make_zip(source_dir, output_zip, include_files=None):
    if os.path.exists(output_zip):
        os.remove(output_zip)
    with zipfile.ZipFile(output_zip, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        if include_files is not None:
            for rel_path in include_files:
                abs_path = os.path.join(source_dir, rel_path)
                if os.path.isfile(abs_path):
                    # Always write with forward slash for Linux/cPanel compatibility
                    arcname = rel_path.replace('\\', '/')
                    zf.write(abs_path, arcname=arcname)
        else:
            for root, dirs, files in os.walk(source_dir):
                for file in files:
                    abs_path = os.path.join(root, file)
                    rel_path = os.path.relpath(abs_path, source_dir).replace('\\', '/')
                    zf.write(abs_path, arcname=rel_path)

if __name__ == '__main__':
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    dist_dir = os.path.join(base_dir, 'dist')

    # Ensure dist/.htaccess is up to date with public/.htaccess
    public_htaccess = os.path.join(base_dir, 'public', '.htaccess')
    dist_htaccess = os.path.join(dist_dir, '.htaccess')
    if os.path.exists(public_htaccess):
        with open(public_htaccess, 'rb') as f_in, open(dist_htaccess, 'wb') as f_out:
            f_out.write(f_in.read())

    # Find the main bundle JS file
    assets_dir = os.path.join(dist_dir, 'assets')
    js_files = [f for f in os.listdir(assets_dir) if f.startswith('index-') and f.endswith('.js')]
    css_files = [f for f in os.listdir(assets_dir) if f.startswith('index-') and f.endswith('.css')]

    # 1. blog_update.zip (Ultra-lightweight: index.html, .htaccess, and index JS/CSS)
    quick_files = ['index.html', '.htaccess']
    for js in js_files:
        quick_files.append(os.path.join('assets', js))
    for css in css_files:
        quick_files.append(os.path.join('assets', css))

    # Also include newly added webp assets if needed
    for extra in ['black.webp', 'black1.webp', 'op2.webp']:
        p = os.path.join('assets', extra)
        if os.path.exists(os.path.join(dist_dir, p)):
            quick_files.append(p)

    blog_zip = os.path.join(base_dir, 'blog_update.zip')
    make_zip(dist_dir, blog_zip, quick_files)
    print(f"Created {blog_zip} ({os.path.getsize(blog_zip):,} bytes)")

    # 2. cpanel_upload.zip (Complete dist build)
    cpanel_zip = os.path.join(base_dir, 'cpanel_upload.zip')
    try:
        make_zip(dist_dir, cpanel_zip)
        print(f"Created {cpanel_zip} ({os.path.getsize(cpanel_zip):,} bytes)")
    except Exception as e:
        alt_zip = os.path.join(base_dir, 'cpanel_upload_latest.zip')
        make_zip(dist_dir, alt_zip)
        print(f"Created {alt_zip} ({os.path.getsize(alt_zip):,} bytes)")
