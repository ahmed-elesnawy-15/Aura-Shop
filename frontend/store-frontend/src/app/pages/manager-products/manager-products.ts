
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ManagerProduct, ProductService } from '../../services/product';
import { Category, CategoryService } from '../../services/category';
import { TranslatePipe } from '../../shared/translate.pipe';
import { LanguageSwitcher } from '../../shared/language-switcher';
import { LanguageService } from '../../services/language';
import { LocalizedCurrencyPipe } from '../../shared/localized-currency.pipe';

@Component({
  selector: 'app-manager-products',
  standalone: true,
  imports: [FormsModule, RouterLink, TranslatePipe, LanguageSwitcher, LocalizedCurrencyPipe],
  templateUrl: './manager-products.html',
  styleUrl: './manager-products.css',
})
export class ManagerProducts implements OnInit {
  products: ManagerProduct[] = [];
  categories: Category[] = [];

  loading = true;
  categoriesLoading = false;
  errorMessage = '';
  successMessage = '';

  showAddForm = false;
  isSaving = false;
  isUpdating = false;
  isReadingImage = false;
  editingProductId: number | null = null;
  editingProductImage = '';

  newProduct = {
    name: '',
    description: '',
    price: 0,
    quantity: 0,
    categoryId: 0,
    imageData: '',
  };

  editProductData = {
    name: '',
    description: '',
    price: 0,
    quantity: 0,
    categoryId: 0,
    imageData: '',
  };

  constructor(
    private productService: ProductService,
    private categoryService: CategoryService,
    private cdr: ChangeDetectorRef,
    private language: LanguageService,
  ) {}

  getCategoryName(categoryId: number | null | undefined): string {
  const category = this.categories.find(
    (item) => item.id === categoryId
  );

  return category ? category.name : 'Uncategorized';
}

  ngOnInit(): void {
    this.loadProducts();
    this.loadCategories();
  }

  loadProducts(): void {
    this.loading = true;

    this.productService.getManagerProducts().subscribe({
      next: (products) => {
        this.products = products;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error loading manager products:', error);
        this.errorMessage = 'Could not load products. Please try again.';
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  loadCategories(): void {
    this.categoriesLoading = true;

    this.categoryService.getCategories().subscribe({
      next: (categories) => {
        this.categories = categories;
        this.categoriesLoading = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error loading categories:', error);
        this.categoriesLoading = false;
        this.errorMessage = 'Could not load categories.';
        this.cdr.detectChanges();
      },
    });
  }

  openAddForm(): void {
    this.showAddForm = true;
    this.errorMessage = '';
    this.successMessage = '';
  }

  cancelAddForm(): void {
    this.showAddForm = false;
    this.newProduct = {
      name: '',
      description: '',
      price: 0,
      quantity: 0,
      categoryId: 0,
      imageData: '',
    };
  }

  onImageSelected(event: Event, isEdit = false): void {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
      this.errorMessage = 'Choose a JPEG, PNG, WebP, or GIF image.';
      input.value = '';
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      this.errorMessage = 'Image must be 2 MB or smaller.';
      input.value = '';
      return;
    }

    this.errorMessage = '';
    this.isReadingImage = true;
    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        this.errorMessage = 'Could not read the selected image.';
      } else if (isEdit) {
        this.editProductData.imageData = reader.result;
        this.editingProductImage = reader.result;
      } else {
        this.newProduct.imageData = reader.result;
      }

      this.isReadingImage = false;
      this.cdr.detectChanges();
    };

    reader.onerror = () => {
      this.errorMessage = 'Could not read the selected image.';
      this.isReadingImage = false;
      this.cdr.detectChanges();
    };

    reader.readAsDataURL(file);
  }

  saveProduct(): void {
    if (
      !this.newProduct.name.trim() ||
      !this.newProduct.description.trim() ||
      !this.isValidImageData(this.newProduct.imageData) ||
      !Number.isFinite(Number(this.newProduct.price)) ||
      this.newProduct.price <= 0 ||
      !Number.isInteger(Number(this.newProduct.quantity)) ||
      this.newProduct.quantity < 0 ||
      !this.categories.some(
        (category) => category.id === Number(this.newProduct.categoryId),
      )
    ) {
      this.errorMessage =
        'Enter valid product details and select a category.';
      this.successMessage = '';
      return;
    }

    this.isSaving = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.productService
      .createProduct({
        name: this.newProduct.name.trim(),
        description: this.newProduct.description.trim(),
        price: Math.round(Number(this.newProduct.price) * 100),
        quantity: Number(this.newProduct.quantity),
        categoryId: Number(this.newProduct.categoryId),
        imageData: this.newProduct.imageData,
      })
      .subscribe({
        next: (response) => {
          this.isSaving = false;
          this.showAddForm = false;

          this.newProduct = {
            name: '',
            description: '',
            price: 0,
            quantity: 0,
            categoryId: 0,
            imageData: '',
          };

          this.successMessage =
            response.message || 'Product added successfully!';

          this.loadProducts();
          this.cdr.detectChanges();
        },
        error: (error) => {
          console.error('Error adding product:', error);
          this.isSaving = false;
          this.errorMessage =
            error.error?.message || 'Could not add the product.';
          this.cdr.detectChanges();
        },
      });
  }

  startEdit(product: ManagerProduct): void {
    this.editingProductId = product.id;

    this.editProductData = {
      name: product.name,
      description: product.description,
      price: product.price / 100,
      quantity: product.quantity,
      categoryId: product.categoryId || 0,
      imageData: '',
    };
    this.editingProductImage = product.imageUrl;

    this.errorMessage = '';
    this.successMessage = '';
  }

  cancelEdit(): void {
    this.editingProductId = null;

    this.editProductData = {
      name: '',
      description: '',
      price: 0,
      quantity: 0,
      categoryId: 0,
      imageData: '',
    };
    this.editingProductImage = '';

    this.errorMessage = '';
  }

  saveEdit(): void {
    if (this.editingProductId === null) {
      return;
    }

    if (
      !this.editProductData.name.trim() ||
      !this.editProductData.description.trim() ||
      (this.editProductData.imageData !== '' &&
        !this.isValidImageData(this.editProductData.imageData)) ||
      !Number.isFinite(Number(this.editProductData.price)) ||
      this.editProductData.price <= 0 ||
      !Number.isInteger(Number(this.editProductData.quantity)) ||
      this.editProductData.quantity < 0 ||
      !this.categories.some(
        (category) =>
          category.id === Number(this.editProductData.categoryId),
      )
    ) {
      this.errorMessage =
        'Enter valid product details and select a category.';
      this.successMessage = '';
      return;
    }

    this.isUpdating = true;
    this.errorMessage = '';
    this.successMessage = '';

    const productId = this.editingProductId;

    this.productService
      .updateProduct(productId, {
        name: this.editProductData.name.trim(),
        description: this.editProductData.description.trim(),
        price: Math.round(Number(this.editProductData.price) * 100),
        quantity: Number(this.editProductData.quantity),
        categoryId: Number(this.editProductData.categoryId),
        ...(this.editProductData.imageData
          ? { imageData: this.editProductData.imageData }
          : {}),
      })
      .subscribe({
        next: (response) => {
          this.isUpdating = false;
          this.editingProductId = null;

          this.editProductData = {
            name: '',
            description: '',
            price: 0,
            quantity: 0,
            categoryId: 0,
            imageData: '',
          };
          this.editingProductImage = '';

          this.successMessage =
            response.message || 'Product updated successfully!';

          this.loadProducts();
          this.cdr.detectChanges();
        },
        error: (error) => {
          console.error('Error updating product:', error);
          this.isUpdating = false;
          this.errorMessage =
            error.error?.message || 'Could not update the product.';
          this.cdr.detectChanges();
        },
      });
  }

  deleteProduct(product: ManagerProduct): void {
    const confirmed = confirm(
      this.language.translate('Are you sure you want to delete "{name}"?', {
        name: product.name,
      }),
    );

    if (!confirmed) {
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';

    this.productService.deleteProduct(product.id).subscribe({
      next: (response) => {
        this.successMessage =
          response.message || 'Product deleted successfully!';

        this.loadProducts();
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error deleting product:', error);
        this.errorMessage =
          error.error?.message || 'Could not delete the product.';
        this.cdr.detectChanges();
      },
    });
  }

  private isValidImageData(value: string): boolean {
    return /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(
      value,
    );
  }
}
