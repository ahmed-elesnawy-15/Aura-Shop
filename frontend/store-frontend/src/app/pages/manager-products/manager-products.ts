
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
  editingProductId: number | null = null;

  newProduct = {
    name: '',
    description: '',
    price: 0,
    quantity: 0,
    categoryId: 0,
    imageUrl: '',
  };

  editProductData = {
    name: '',
    description: '',
    price: 0,
    quantity: 0,
    categoryId: 0,
    imageUrl: '',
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
      imageUrl: '',
    };
  }

  saveProduct(): void {
    if (
      !this.newProduct.name.trim() ||
      !this.newProduct.description.trim() ||
      !this.isValidImageUrl(this.newProduct.imageUrl) ||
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
        price: Number(this.newProduct.price),
        quantity: Number(this.newProduct.quantity),
        categoryId: Number(this.newProduct.categoryId),
        imageUrl: this.newProduct.imageUrl.trim(),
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
            imageUrl: '',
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
      price: product.price,
      quantity: product.quantity,
      categoryId: product.categoryId || 0,
      imageUrl: product.imageUrl,
    };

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
      imageUrl: '',
    };

    this.errorMessage = '';
  }

  saveEdit(): void {
    if (this.editingProductId === null) {
      return;
    }

    if (
      !this.editProductData.name.trim() ||
      !this.editProductData.description.trim() ||
      !this.isValidImageUrl(this.editProductData.imageUrl) ||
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
        price: Number(this.editProductData.price),
        quantity: Number(this.editProductData.quantity),
        categoryId: Number(this.editProductData.categoryId),
        imageUrl: this.editProductData.imageUrl.trim(),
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
            imageUrl: '',
          };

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

  private isValidImageUrl(value: string): boolean {
    if (!value.trim()) {
      return false;
    }

    if (value.startsWith('/products/')) {
      return !value.includes('..');
    }

    try {
      return ['http:', 'https:'].includes(new URL(value).protocol);
    } catch {
      return false;
    }
  }
}
